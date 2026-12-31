import { parseTemplate, type TemplateInput } from './catalog-domain.js';

export const csvColumns = ['record_type', 'sku', 'name', 'silhouette', 'gsm', 'moq', 'base_price_usd',
  'archived', 'code', 'chest_width_mm', 'length_mm', 'price_usd', 'active'] as const;
const galleryColumns = [...csvColumns, 'fabric', 'lead_time_days'] as const;
type Column = typeof csvColumns[number];
export type CsvIssue = { row: number; column: string; message: string };
export type CsvTemplate = TemplateInput & { archived: boolean };
type Row = { line: number; cells: string[] };

function readRows(text: string): { rows: Row[]; errors: CsvIssue[] } {
  const rows: Row[] = [], errors: CsvIssue[] = [];
  let cells: string[] = [], cell = '', quoted = false, closed = false, line = 1, start = 1;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') { quoted = false; closed = true; }
      else { cell += c; if (c === '\n') line++; }
    } else if (c === '"' && !cell && !closed) quoted = true;
    else if (c === ',') { cells.push(cell); cell = ''; closed = false; }
    else if (c === '\r' || c === '\n') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      cells.push(cell);
      if (cells.some(v => v.trim())) rows.push({ line: start, cells });
      cells = []; cell = ''; closed = false; line++; start = line;
    } else if (c === '"' || closed) {
      errors.push({ row: line, column: '', message: 'Unexpected character around a quoted field.' });
      return { rows, errors };
    } else cell += c;
  }
  if (quoted) errors.push({ row: start, column: '', message: 'Unclosed quoted field.' });
  else {
    cells.push(cell);
    if (cells.some(v => v.trim())) rows.push({ line: start, cells });
  }
  return { rows, errors };
}

export function validateCatalogCsv(value: unknown): { templates: CsvTemplate[]; errors: CsvIssue[] } {
  const errors: CsvIssue[] = [], templates: CsvTemplate[] = [];
  const issue = (row: number, column: string, message: string) => errors.push({ row, column, message });
  if (typeof value !== 'string' || Buffer.byteLength(value, 'utf8') > 1_000_000) {
    issue(1, '', 'Provide a UTF-8 CSV file up to 1 MB.'); return { templates, errors };
  }
  const parsed = readRows(value);
  errors.push(...parsed.errors);
  const header = parsed.rows.shift();
  if (header?.cells.map(v => v.trim()).join(',') === 'sku,name,silhouette,gsm,moq,price,sizes_json,addons_json,archived') {
    const seen = new Set<string>();
    if (!parsed.rows.length || parsed.rows.length > 5000) issue(1, '', 'Provide between 1 and 5,000 data rows.');
    for (const row of parsed.rows) {
      const [sku, name, silhouette, gsm, moq, price, sizes, addons, archived] = row.cells.map(v => v.trim());
      if (row.cells.length !== 9 || !['true', 'false'].includes(archived?.toLowerCase())) {
        issue(row.line, '', 'Expected nine columns and a true/false archived value.'); continue;
      }
      try {
        const template = parseTemplate({ sku, name, silhouette, gsm: gsm ? Number(gsm) : NaN,
          moq: moq ? Number(moq) : NaN, price: price ? Number(price) : NaN,
          sizes: JSON.parse(sizes), addons: JSON.parse(addons) });
        if (seen.has(template.sku)) { issue(row.line, 'sku', 'Duplicate SKU.'); continue; }
        seen.add(template.sku);
        templates.push({ ...template, archived: archived.toLowerCase() === 'true' });
      } catch (e) { issue(row.line, '', e instanceof Error ? e.message : 'Invalid template or JSON.'); }
    }
    return { templates, errors };
  }
  const headerText = header?.cells.map(v => v.trim()).join(',');
  const hasGallery = headerText === galleryColumns.join(',');
  if (!header || (!hasGallery && headerText !== csvColumns.join(','))) {
    issue(1, '', 'Headers must match the downloadable catalog CSV template.'); return { templates, errors };
  }
  if (!parsed.rows.length || parsed.rows.length > 5000) {
    issue(1, '', 'Provide between 1 and 5,000 data rows.'); return { templates, errors };
  }
  type Group = { line: number; sku: string; name: string; silhouette: string; gsm: number; moq: number; price: number;
    fabric?: string | null; leadTimeDays?: number | null;
    archived: boolean; sizes: CsvTemplate['sizes']; addons: CsvTemplate['addons']; sizeCodes: Set<string>; addonCodes: Set<string> };
  const groups = new Map<string, Group>();
  type GalleryColumn = typeof galleryColumns[number];
  const details: { line: number; type: string; sku: string; fields: Record<GalleryColumn, string> }[] = [];
  for (const row of parsed.rows) {
    const columns = hasGallery ? galleryColumns : csvColumns;
    if (row.cells.length !== columns.length) { issue(row.line, '', `Expected ${columns.length} columns.`); continue; }
    const fields = Object.fromEntries(galleryColumns.map((c, i) => [c, row.cells[i]?.trim() ?? ''])) as Record<GalleryColumn, string>;
    const type = fields.record_type.toUpperCase(), sku = fields.sku.toUpperCase();
    if (!['TEMPLATE', 'SIZE', 'ADDON'].includes(type)) { issue(row.line, 'record_type', 'Use TEMPLATE, SIZE or ADDON.'); continue; }
    if (!/^[A-Z0-9_-]{1,40}$/.test(sku)) { issue(row.line, 'sku', 'Use a valid SKU code.'); continue; }
    const allowed: GalleryColumn[] = type === 'TEMPLATE'
      ? ['record_type','sku','name','silhouette','gsm','moq','base_price_usd','archived','fabric','lead_time_days']
      : type === 'SIZE' ? ['record_type','sku','code','chest_width_mm','length_mm','price_usd']
      : ['record_type','sku','name','code','price_usd','active'];
    for (const column of galleryColumns) {
      if (!allowed.includes(column) && fields[column]) issue(row.line, column, `Leave this column empty for ${type} rows.`);
    }
    if (type !== 'TEMPLATE') { details.push({ line: row.line, type, sku, fields }); continue; }
    if (groups.has(sku)) { issue(row.line, 'sku', 'Duplicate TEMPLATE row for this SKU.'); continue; }
    function number(column: Column, min: number, integer = false) {
      const n = Number(fields[column]);
      if (!fields[column] || !Number.isFinite(n) || n < min || n > 99999999 || (integer && !Number.isSafeInteger(n)))
        issue(row.line, column, `Enter ${integer ? 'a whole number' : 'a number'} of at least ${min}.`);
      return n;
    }
    if (!fields.name || fields.name.length > 120) issue(row.line, 'name', 'Enter a name up to 120 characters.');
    if (!/^[A-Z0-9_-]{1,40}$/i.test(fields.silhouette)) issue(row.line, 'silhouette', 'Enter a valid silhouette code.');
    if (!['true', 'false'].includes(fields.archived.toLowerCase())) issue(row.line, 'archived', 'Use true or false.');
    if (fields.fabric.length > 120) issue(row.line, 'fabric', 'Use a fabric name up to 120 characters.');
    if (fields.lead_time_days && (!Number.isSafeInteger(Number(fields.lead_time_days)) ||
      Number(fields.lead_time_days) < 1 || Number(fields.lead_time_days) > 99999999))
      issue(row.line, 'lead_time_days', 'Enter a positive whole number of days.');
    groups.set(sku, { line: row.line, sku, name: fields.name, silhouette: fields.silhouette,
      gsm: number('gsm', 1, true), moq: number('moq', 1, true), price: number('base_price_usd', 0),
      ...(hasGallery ? { fabric: fields.fabric || null, leadTimeDays: fields.lead_time_days ? Number(fields.lead_time_days) : null } : {}),
      archived: fields.archived.toLowerCase() === 'true', sizes: [], addons: [], sizeCodes: new Set(), addonCodes: new Set() });
  }
  for (const { line, type, sku, fields: f } of details) {
    const group = groups.get(sku);
    if (!group) { issue(line, 'sku', 'Add a TEMPLATE row for this SKU.'); continue; }
    const code = f.code.toUpperCase();
    if (!/^[A-Z0-9_-]{1,40}$/.test(code)) { issue(line, 'code', 'Enter a valid code.'); continue; }
    const codes = type === 'SIZE' ? group.sizeCodes : group.addonCodes;
    if (codes.has(code)) { issue(line, 'code', 'Duplicate code for this SKU and record type.'); continue; }
    codes.add(code);
    const number = (column: Column, min: number) => {
      const n = Number(f[column]);
      if (!f[column] || !Number.isFinite(n) || n < min || n > 99999999)
        issue(line, column, `Enter a number of at least ${min}.`);
      return n;
    };
    if (type === 'SIZE') group.sizes.push({ code, chestWidth: number('chest_width_mm', .001),
      length: number('length_mm', .001), price: number('price_usd', 0) });
    else {
      if (!f.name || f.name.length > 120) issue(line, 'name', 'Enter an add-on name up to 120 characters.');
      if (!['true', 'false'].includes(f.active.toLowerCase())) issue(line, 'active', 'Use true or false.');
      group.addons.push({ code, name: f.name, price: number('price_usd', 0), active: f.active.toLowerCase() === 'true' });
    }
  }
  for (const group of groups.values()) {
    if (!group.sizes.length) issue(group.line, 'record_type', 'Add at least one SIZE row for this SKU.');
    if (group.sizes.length > 100 || group.addons.length > 100) issue(group.line, '', 'Maximum 100 sizes and 100 add-ons per template.');
    try {
      const { line: _line, sizeCodes: _s, addonCodes: _a, archived, ...input } = group;
      templates.push({ ...parseTemplate(input), archived });
    } catch (e) {
      if (!errors.some(err => err.row === group.line || details.some(d => d.sku === group.sku && d.line === err.row)))
        issue(group.line, '', e instanceof Error ? e.message : 'Invalid template.');
    }
  }
  return { templates, errors };
}

export function encodeCatalogCsv(templates: CsvTemplate[]) {
  const extended = templates.some(t => t.fabric !== undefined || t.leadTimeDays !== undefined);
  const rows: (string | number | boolean)[][] = [Array.from(extended ? galleryColumns : csvColumns)];
  for (const t of templates) {
    rows.push(['TEMPLATE', t.sku, t.name, t.silhouette, t.gsm, t.moq, t.price, t.archived, '', '', '', '', '']);
    for (const s of t.sizes) rows.push(['SIZE', t.sku, '', '', '', '', '', '', s.code, s.chestWidth, s.length, s.price, '']);
    for (const a of t.addons) rows.push(['ADDON', t.sku, a.name, '', '', '', '', '', a.code, '', '', a.price, a.active]);
    if (extended) {
      const first = rows.length - 1 - t.sizes.length - t.addons.length;
      rows[first].push(t.fabric ?? '', t.leadTimeDays ?? '');
      for (let i = first + 1; i < rows.length; i++) rows[i].push('', '');
    }
  }
  const cell = (v: string | number | boolean) => '"' + String(v).replace(/"/g, '""') + '"';
  return '\uFEFF' + rows.map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
}

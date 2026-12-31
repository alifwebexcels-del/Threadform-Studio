export class CatalogError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}

export type SizeInput = { code: string; chestWidth: number; length: number; price: number };
export type AddonInput = { code: string; name: string; price: number; active: boolean };
export type TemplateInput = {
  sku: string; name: string; silhouette: string; gsm: number; moq: number; price: number;
  fabric?: string | null; leadTimeDays?: number | null;
  sizes: SizeInput[]; addons: AddonInput[];
};

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new CatalogError('Expected an object.');
  return value as Record<string, unknown>;
}
function text(value: unknown, label: string) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 120) throw new CatalogError(`Enter a valid ${label}.`);
  return value.trim();
}
function number(value: unknown, label: string, minimum: number, integer = false) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum || value > 99999999 ||
    (integer && !Number.isSafeInteger(value))) throw new CatalogError(`Enter a valid ${label}.`);
  return value;
}
function code(value: unknown, label: string) {
  const result = text(value, label).toUpperCase();
  if (!/^[A-Z0-9_-]+$/.test(result) || result.length > 40) throw new CatalogError(`${label} must use letters, numbers, hyphens or underscores.`);
  return result;
}
export function parseTemplate(value: unknown): TemplateInput {
  const input = record(value);
  if (!Array.isArray(input.sizes) || !input.sizes.length || input.sizes.length > 100)
    throw new CatalogError('Add at least one size, up to 100 sizes.');
  if (!Array.isArray(input.addons) || input.addons.length > 100) throw new CatalogError('Invalid add-on list.');
  const sizes = input.sizes.map(value => {
    const row = record(value);
    return { code: code(row.code, 'Size code'), chestWidth: number(row.chestWidth, 'chest width', .001),
      length: number(row.length, 'length', .001), price: number(row.price, 'size price', 0) };
  });
  const addons = input.addons.map(value => {
    const row = record(value);
    if (typeof row.active !== 'boolean') throw new CatalogError('Invalid add-on state.');
    return { code: code(row.code, 'Add-on code'), name: text(row.name, 'add-on name'),
      price: number(row.price, 'add-on price', 0), active: row.active };
  });
  if (new Set(sizes.map(s => s.code)).size !== sizes.length || new Set(addons.map(a => a.code)).size !== addons.length)
    throw new CatalogError('Size and add-on codes must be unique within their lists.');
  const gallery = {
    ...(input.fabric === undefined ? {} : { fabric: input.fabric === null || input.fabric === '' ? null : text(input.fabric, 'fabric') }),
    ...(input.leadTimeDays === undefined ? {} : { leadTimeDays: input.leadTimeDays === null ? null : number(input.leadTimeDays, 'lead time', 1, true) }),
  };
  return { ...gallery, sku: code(input.sku, 'SKU'), name: text(input.name, 'template name'),
    silhouette: code(input.silhouette, 'Silhouette'), gsm: number(input.gsm, 'GSM', 1, true),
    moq: number(input.moq, 'MOQ', 1, true), price: number(input.price, 'base price', 0), sizes, addons };
}

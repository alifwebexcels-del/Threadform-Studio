import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { Submission } from './order-domain.js';

type DocumentInput = {
  orderId: string; createdAt: string; expiresOn: string;
  snapshot: { submission: Submission; design: unknown; quote: unknown; template?: unknown; zones?: unknown };
};
type Row = Record<string, unknown>;
const object = (value: unknown): Row => value && typeof value === 'object' && !Array.isArray(value) ? value as Row : {};
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const string = (value: unknown, fallback = 'Not provided') => typeof value === 'string' && value ? value : fallback;
const number = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};
// Standard PDF fonts have a limited character set.
const printable = (value: string) => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '?');
const ink = rgb(.10, .19, .17);
const muted = rgb(.35, .42, .39);
const accent = rgb(.09, .39, .30);

class DocumentLayout {
  page: PDFPage;
  y = 0;
  constructor(readonly pdf: PDFDocument, readonly regular: PDFFont, readonly bold: PDFFont, readonly title: string, readonly orderId: string) {
    this.page = pdf.addPage([595, 842]);
    this.header();
  }
  header() {
    this.page.drawRectangle({ x: 0, y: 827, width: 595, height: 15, color: accent });
    this.page.drawText('THREADFORM STUDIO', { x: 42, y: 793, size: 10, font: this.bold, color: accent });
    this.page.drawText(this.title, { x: 42, y: 756, size: 27, font: this.bold, color: ink });
    this.page.drawText(printable(this.orderId), { x: 42, y: 734, size: 10, font: this.regular, color: muted });
    this.y = 703;
  }
  space(height: number) {
    if (this.y - height < 50) { this.page = this.pdf.addPage([595, 842]); this.header(); }
  }
  line(value: string, bold = false, size = 11) {
    const font = bold ? this.bold : this.regular;
    const words = printable(value).split(/\s+/);
    let current = '';
    const write = (line: string) => {
      this.space(size + 7);
      this.page.drawText(line, { x: 42, y: this.y, size, font, color: bold ? ink : muted });
      this.y -= size + 7;
    };
    for (let word of words) {
      while (font.widthOfTextAtSize(word, size) > 510 && word.length > 1) {
        if (current) { write(current); current = ''; }
        let n = word.length - 1;
        while (n > 1 && font.widthOfTextAtSize(word.slice(0, n), size) > 510) n--;
        write(word.slice(0, n)); word = word.slice(n);
      }
      const candidate = current ? current + ' ' + word : word;
      if (current && font.widthOfTextAtSize(candidate, size) > 510) { write(current); current = word; }
      else current = candidate;
    }
    if (current) write(current);
  }
  heading(value: string) {
    this.space(38); this.y -= 8;
    this.page.drawLine({ start: { x: 42, y: this.y }, end: { x: 553, y: this.y }, thickness: .7, color: rgb(.80, .85, .82) });
    this.y -= 21; this.line(value, true, 14);
  }
  table(headers: string[], rows: string[][], widths: number[]) {
    const drawRow = (cells: string[], heading: boolean) => {
      const height = 23;
      let x = 42;
      cells.forEach((cell, index) => {
        const width = widths[index];
        this.page.drawRectangle({ x, y: this.y - height + 5, width, height,
          color: heading ? rgb(.91, .95, .92) : rgb(1, 1, 1),
          borderColor: rgb(.81, .86, .82), borderWidth: .5 });
        const font = heading ? this.bold : this.regular;
        let value = printable(cell);
        while (value.length > 1 && font.widthOfTextAtSize(value, 10) > width - 12) value = value.slice(0, -1);
        this.page.drawText(value, { x: x + 6, y: this.y - 10, size: 10, font, color: ink });
        x += width;
      });
      this.y -= height;
    };
    this.space(50); drawRow(headers, true);
    for (const row of rows) {
      if (this.y - 23 < 50) { this.space(23); drawRow(headers, true); }
      drawRow(row, false);
    }
    this.y -= 8;
  }
  async finish() {
    const pages = this.pdf.getPages();
    pages.forEach((page, index) => page.drawText(`Threadform Studio  |  ${index + 1} / ${pages.length}`,
      { x: 42, y: 25, size: 9, font: this.regular, color: muted }));
    return Buffer.from(await this.pdf.save());
  }
}

async function layout(title: string, orderId: string) {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  return new DocumentLayout(pdf, regular, bold, title, orderId);
}

export async function renderCustomerDocument(data: DocumentInput, kind: 'quote' | 'invoice') {
  const doc = await layout(kind === 'quote' ? 'Customer quote' : 'Customer invoice', data.orderId);
  const quote = object(data.snapshot.quote);
  const design = object(data.snapshot.design);
  const currency = string(quote.currency, data.snapshot.submission.currency);
  const rate = number(quote.unitsPerUsd);
  doc.line(`Issued: ${data.createdAt.slice(0, 10)}`);
  doc.line(`Quote expires: ${data.expiresOn}`);
  doc.line(`Customer reference: ${data.snapshot.submission.userId}`);
  doc.line(`Design: ${string(design.name)}`);
  doc.heading('Size breakdown');
  doc.table(['Size', 'Quantity', 'Unit price (USD)'],
    list(quote.sizes).map(object).map(item => [string(item.code), String(item.quantity), String(item.priceUsd)]), [150, 150, 211]);
  doc.heading('Add-ons');
  const addons = list(quote.addons).map(object);
  if (!addons.length) doc.line('No add-ons selected.');
  for (const addon of addons) doc.line(`${string(addon.code)} - USD ${String(addon.priceUsd)} per garment`);
  doc.heading('Totals');
  doc.line(`Manual FX rate: 1 USD = ${rate ?? 'Not provided'} ${currency}`);
  doc.line(`Total: ${currency} ${string(quote.total)}`, true, 17);
  doc.line(kind === 'quote' ? 'Prices are based on the recorded quote and FX rate.' :
    'Invoice amount is based on the recorded order quote. Payment status is not shown.');
  return doc.finish();
}

const schematicPath = 'M 198 48 Q 220 41 232 43 Q 260 73 288 43 Q 300 41 322 48 L 382 66 Q 398 72 409 88 L 480 167 L 428 212 L 382 172 L 382 466 Q 260 482 138 466 L 138 172 L 92 212 L 40 167 L 111 88 Q 122 72 138 66 Z';
const previewZones: Record<string, [number, number]> = {
  front: [190, 145], back: [165, 145], left: [385, 120], right: [83, 120], neck: [223, 85],
};
function hex(value: unknown) {
  if (typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value)) return null;
  return rgb(...([1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16) / 255) as [number, number, number]));
}
function approximateCmyk(value: string) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16) / 255);
  const k = 1 - Math.max(r, g, b);
  return (k === 1 ? [0, 0, 0, 1] : [(1-r-k)/(1-k), (1-g-k)/(1-k), (1-b-k)/(1-k), k])
    .map(n => Math.round(n * 100));
}

export async function renderTechPack(data: DocumentInput) {
  const doc = await layout('Factory tech pack', data.orderId);
  const design = object(data.snapshot.design);
  const template = object(data.snapshot.template);
  const state = object(design.vectorState);
  const layers = object(state.layers);
  const production = object(state.production);
  const colorMetadata = list(production.colors).map(object);
  doc.line(`Garment: ${string(template.name)} / SKU: ${string(template.sku)}`);
  doc.line(`Design: ${string(design.name)} / Fabric: ${number(template.fabricGsm) ?? 'Not provided'} GSM`);
  doc.heading('Mockup preview');
  doc.space(245);
  const scale = .42, top = doc.y - 8;
  const color = hex(state.garmentColor) ?? rgb(.36, .48, .41);
  for (const [x, label] of [[65, 'Front'], [315, 'Back']] as const) {
    doc.page.drawText(label, { x: x + 82, y: top + 3, size: 10, font: doc.bold, color: ink });
    doc.page.drawSvgPath(schematicPath, { x, y: top - 5, scale, color });
  }
  const colors = new Set<string>();
  for (const meta of colorMetadata) if (hex(meta.hex) && typeof meta.hex === 'string') colors.add(meta.hex.toLowerCase());
  for (const [zone, rawLayers] of Object.entries(layers)) {
    for (const layer of list(rawLayers).map(object)) {
      const fill = hex(layer.color);
      if (fill && typeof layer.color === 'string') colors.add(layer.color.toLowerCase());
      const origin = previewZones[zone];
      if (!origin || !fill) continue;
      const x = zone === 'back' || zone === 'neck' ? 315 : 65;
      const lx = x + (origin[0] + (number(layer.x) ?? 0)) * scale;
      const ly = top - 5 - (origin[1] + (number(layer.y) ?? 0)) * scale;
      const width = (number(layer.width) ?? 0) * scale, height = (number(layer.height) ?? 0) * scale;
      if (width <= 0 || height <= 0) continue;
      if (layer.kind === 'text') {
        const label = printable(string(layer.text, 'Text'));
        const size = Math.min(height * .8, width / Math.max(1, doc.bold.widthOfTextAtSize(label, 1)));
        doc.page.drawText(label, { x: lx, y: ly - height * .8, size, font: doc.bold, color: fill });
      } else if (layer.kind === 'emblem') {
        doc.page.drawSvgPath('M 0 55 L 34 6 L 49 26 L 60 12 L 98 55 L 80 55 L 60 25 L 49 38 L 34 19 L 12 55 Z',
          { x: lx, y: ly, scale: Math.min(width / 100, height / 55), color: fill });
      } else if (layer.kind === 'rect') {
        doc.page.drawRectangle({ x: lx, y: ly - height, width, height, color: fill });
      }
    }
  }
  doc.y = top - 224;
  doc.line('Schematic previews for placement reference. Confirm dimensions against the production pattern.');
  doc.heading('Production colors');
  if (!colors.size) doc.line('No artwork color values recorded.');
  for (const value of colors) {
    const meta = colorMetadata.find(item => typeof item.hex === 'string' && item.hex.toLowerCase() === value);
    const cmyk = list(meta?.cmyk);
    const valid = cmyk.length === 4 && cmyk.every(n => typeof n === 'number' && n >= 0 && n <= 100);
    doc.line(`${value} | Pantone: ${string(meta?.pantone)} | CMYK: ${(valid ? cmyk : approximateCmyk(value)).join('/')}%${valid ? '' : ' (RGB approximation)'}`);
  }
  doc.heading('Size and quantity');
  doc.table(['Size', 'Quantity'], Object.entries(data.snapshot.submission.sizeQuantities)
    .map(([size, quantity]) => [size, String(quantity)]), [255, 256]);
  doc.heading('Placement coordinates');
  const zones = list(data.snapshot.zones).map(object);
  if (!zones.length) doc.line('No placement zones recorded in this snapshot.');
  for (const zone of zones) {
    const geometry = object(zone.geometry);
    const xMm = number(geometry.xMm), yMm = number(geometry.yMm);
    doc.line(`${string(zone.name, string(zone.code))}: X ${xMm ?? 'not provided'} mm, Y ${yMm ?? 'not provided'} mm; max ${String(zone.max_width_mm)} x ${String(zone.max_height_mm)} mm`);
  }
  doc.heading('Artwork positions within zones');
  let positions = 0;
  for (const [zone, rawLayers] of Object.entries(layers)) {
    for (const layer of list(rawLayers).map(object)) {
      const x = number(layer.x), y = number(layer.y);
      if (x === null || y === null) continue;
      positions++;
      doc.line(`${zone} / ${string(layer.name, string(layer.kind, 'Layer'))}: X ${x} mm, Y ${y} mm from zone origin`);
    }
  }
  if (!positions) doc.line('No artwork positions recorded.');
  doc.line('Confirm missing coordinates and approximate color values before production.');
  return doc.finish();
}

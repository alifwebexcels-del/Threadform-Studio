import { CatalogError } from './catalog-domain.js';

export type ZoneInput = {
  code: string; name: string; view: 'Front' | 'Back'; width: number; height: number;
  bleed: number; maxLogoWidth: number; maxLogoHeight: number; x: number; y: number;
};
export type MethodInput = { code: string; name: string; maxColors: number | null; gradients: boolean };
export type ProductionInput = { zones: ZoneInput[]; methods: MethodInput[] };

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new CatalogError('Invalid production settings.');
  return value as Record<string, unknown>;
}
function name(value: unknown) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 120) throw new CatalogError('Enter a valid name.');
  return value.trim();
}
function code(value: unknown) {
  const result = name(value).toUpperCase();
  if (!/^[A-Z0-9_-]{1,40}$/.test(result)) throw new CatalogError('Use letters, numbers, hyphens or underscores for codes.');
  return result;
}
function mm(value: unknown, positive = false) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < (positive ? .001 : 0) || value > 9999999)
    throw new CatalogError('Enter valid millimeter measurements.');
  return Math.round(value * 1000) / 1000;
}
export function parseProduction(value: unknown): ProductionInput {
  const input = object(value);
  if (!Array.isArray(input.zones) || input.zones.length > 100 ||
    !Array.isArray(input.methods) || !input.methods.length || input.methods.length > 100)
    throw new CatalogError('Provide up to 100 zones and at least one print method.');
  const zones = input.zones.map(value => {
    const z = object(value);
    if (z.view !== 'Front' && z.view !== 'Back') throw new CatalogError('Choose a front or back view.');
    const zone: ZoneInput = { code: code(z.code), name: name(z.name), view: z.view, width: mm(z.width, true),
      height: mm(z.height, true), bleed: mm(z.bleed), maxLogoWidth: mm(z.maxLogoWidth, true),
      maxLogoHeight: mm(z.maxLogoHeight, true), x: mm(z.x), y: mm(z.y) };
    if (zone.maxLogoWidth > zone.width - 2 * zone.bleed + 1e-9 ||
      zone.maxLogoHeight > zone.height - 2 * zone.bleed + 1e-9)
      throw new CatalogError(`${zone.name}: maximum logo size must fit inside the bleed margins.`);
    return zone;
  });
  const methods = input.methods.map(value => {
    const m = object(value);
    if (typeof m.gradients !== 'boolean' || (m.maxColors !== null &&
      (typeof m.maxColors !== 'number' || !Number.isSafeInteger(m.maxColors) || m.maxColors < 1 || m.maxColors > 10000)))
      throw new CatalogError('Enter a positive color limit or select full color.');
    return { code: code(m.code), name: name(m.name), maxColors: m.maxColors as number | null, gradients: m.gradients };
  });
  if (new Set(zones.map(z => z.code)).size !== zones.length || new Set(methods.map(m => m.code)).size !== methods.length)
    throw new CatalogError('Zone and print-method codes must be unique within their lists.');
  return { zones, methods };
}

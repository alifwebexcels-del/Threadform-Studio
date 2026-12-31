export class ProfileError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}
const currencies = ['USD', 'GBP', 'EUR', 'PKR'] as const;
function record(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ProfileError('Expected an object.');
  return value as Record<string, unknown>;
}
function text(value: unknown, label: string, required = false, max = 120) {
  if (value == null || value === '') {
    if (required) throw new ProfileError(`Enter ${label}.`);
    return null;
  }
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim()))
    throw new ProfileError(`Enter a valid ${label}.`);
  return value.trim() || null;
}
export function parseProfile(value: unknown) {
  const p = record(value);
  const contactEmail = text(p.contactEmail, 'contact email', false, 254);
  if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) throw new ProfileError('Enter a valid contact email.');
  if (!currencies.includes(p.currency as typeof currencies[number])) throw new ProfileError('Choose USD, GBP, EUR or PKR.');
  return { displayName: text(p.displayName, 'display name', true)!, contactEmail,
    phone: text(p.phone, 'phone'), company: text(p.company, 'company'), currency: p.currency as typeof currencies[number] };
}
export function parseKit(value: unknown) {
  const k = record(value);
  if (typeof k.isDefault !== 'boolean' || !Array.isArray(k.swatches) || k.swatches.length > 50)
    throw new ProfileError('Provide a default setting and up to 50 swatches.');
  const swatches = k.swatches.map(value => {
    const s = record(value);
    const hex = text(s.hex, 'hex color', true, 7)!;
    if (!/^#[\da-f]{6}$/i.test(hex)) throw new ProfileError('Use six-digit hex colors.');
    return { name: text(s.name, 'swatch name', true)!, pantone: text(s.pantone, 'Pantone code', true, 40)!, hex: hex.toUpperCase() };
  });
  return { name: text(k.name, 'brand kit name', true)!, isDefault: k.isDefault, swatches };
}
export function parseArtwork(value: unknown) {
  const a = record(value);
  const filename = text(a.filename, 'filename', true, 180)!;
  if (a.mime !== 'image/png' && a.mime !== 'image/svg+xml') throw new ProfileError('Use a PNG or SVG image.');
  if (typeof a.data !== 'string' || a.data.length > 14_000_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(a.data))
    throw new ProfileError('Artwork must be a valid file up to 10 MB.');
  const content = Buffer.from(a.data, 'base64');
  if (!content.length || content.length > 10 * 1024 * 1024) throw new ProfileError('Artwork must be at most 10 MB.');
  const png = content.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const svg = /<svg(?:\s|>)/i.test(content.toString('utf8', 0, Math.min(content.length, 4096)));
  if ((a.mime === 'image/png' && !png) || (a.mime === 'image/svg+xml' && !svg)) throw new ProfileError('Artwork format does not match its type.');
  return { filename, mime: a.mime, content };
}

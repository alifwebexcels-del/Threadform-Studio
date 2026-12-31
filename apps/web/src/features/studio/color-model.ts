export type RGB = { r: number; g: number; b: number };
export type CMYK = { c: number; m: number; y: number; k: number };
export type ColorSpec =
  | { mode: 'RGB' }
  | { mode: 'CMYK'; values: CMYK }
  | { mode: 'PANTONE_SOLID_COATED'; code: string };

const byte = (value: number) => Math.round(Math.max(0, Math.min(255, value)));
const percent = (value: number) => Math.max(0, Math.min(100, value)) / 100;

export function hexToRgb(hex: string): RGB | null {
  if (!/^#[\da-f]{6}$/i.test(hex)) return null;
  return { r: parseInt(hex.slice(1, 3), 16), g: parseInt(hex.slice(3, 5), 16), b: parseInt(hex.slice(5, 7), 16) };
}

export function rgbToHex({ r, g, b }: RGB) {
  return '#' + [r, g, b].map(value => byte(value).toString(16).padStart(2, '0')).join('');
}

export function rgbToCmyk({ r, g, b }: RGB): CMYK {
  const k = 1 - Math.max(r, g, b) / 255;
  if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 };
  const round = (n: number) => Math.round(n * 100);
  return { c: round((1 - r / 255 - k) / (1 - k)), m: round((1 - g / 255 - k) / (1 - k)),
    y: round((1 - b / 255 - k) / (1 - k)), k: round(k) };
}

export function cmykToRgb({ c, m, y, k }: CMYK): RGB {
  const black = 1 - percent(k);
  return { r: byte(255 * (1 - percent(c)) * black), g: byte(255 * (1 - percent(m)) * black),
    b: byte(255 * (1 - percent(y)) * black) };
}

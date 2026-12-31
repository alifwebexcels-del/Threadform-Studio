import type { Layer } from './model';

export const fontChoices = [
  { id: 'inter', name: 'Inter', file: '/studio-fonts/inter.woff2' },
  { id: 'manrope', name: 'Manrope', file: '/studio-fonts/manrope.woff2' },
] as const;
export type StudioFont = string;
export type TextStyle = { font: StudioFont; weight: number; tracking: number; curve: number; fontSize: number };

export function textStyle(layer: Pick<Layer, 'textStyle'>): TextStyle {
  return { font: 'inter', weight: 700, tracking: 0, curve: 0, fontSize: 18, ...layer.textStyle };
}

const fonts = new Map<string, Promise<import('fontkit').Font>>();
const localFonts = new Map<string, () => Promise<ArrayBuffer>>();
const localChoices = new Map<string, { id: string; name: string }>();
export type LocalFont = { family: string; fullName: string; postscriptName: string; blob: () => Promise<Blob> };

export function registerLocalFonts(items: LocalFont[]) {
  return items.map(item => {
    const id = `local:${item.postscriptName}`;
    localFonts.set(id, async () => (await item.blob()).arrayBuffer());
    const choice = { id, name: item.fullName };
    localChoices.set(id, choice);
    return choice;
  });
}

export function availableLocalFonts() {
  return [...localChoices.values()];
}

export function localFontAccess() {
  return (window as Window & { queryLocalFonts?: () => Promise<LocalFont[]> }).queryLocalFonts;
}

async function loadFont(style: TextStyle) {
  const key = `${style.font}-${style.weight}`;
  let pending = fonts.get(key);
  if (!pending) {
    pending = (async () => {
      const fontkit = await import('fontkit');
      const local = localFonts.get(style.font);
      let bytes: ArrayBuffer;
      if (style.font.startsWith('local:')) {
        if (!local) throw new Error('Enable system fonts again to use this font.');
        bytes = await local();
      } else {
        const choice = fontChoices.find(item => item.id === style.font) ?? fontChoices[0];
        const response = await fetch(choice.file);
        if (!response.ok) throw new Error('Unable to load the selected font.');
        bytes = await response.arrayBuffer();
      }
      const font = fontkit.create(new Uint8Array(bytes));
      if (!('layout' in font)) throw new Error('Unsupported font collection.');
      return font.variationAxes.wght ? font.getVariation({ wght: style.weight }) : font;
    })();
    fonts.set(key, pending);
    void pending.catch(() => fonts.delete(key));
  }
  return pending;
}

/** Build paths in a 100-unit-high box with the font's natural aspect ratio. */
export async function buildTextShape(layer: Pick<Layer, 'text' | 'textStyle'>) {
  const style = textStyle(layer);
  if (!layer.text?.trim()) return { paths: [], width: 0, height: 0 };
  const font = await loadFont(style);
  const run = font.layout(layer.text);
  if (run.glyphs.some(glyph => glyph.id === 0)) throw new Error('The selected font does not contain every character.');
  const tracking = style.tracking * font.unitsPerEm;
  const total = run.positions.reduce((sum, position) => sum + position.xAdvance, 0) +
    Math.max(0, run.glyphs.length - 1) * tracking;
  const angle = Math.max(-120, Math.min(120, style.curve)) * Math.PI / 180;
  const paths: import('fontkit').Path[] = [];
  let pen = 0;
  for (let index = 0; index < run.glyphs.length; index++) {
    const glyph = run.glyphs[index], position = run.positions[index];
    const advance = position.xAdvance;
    const center = pen + advance / 2;
    const theta = Math.abs(angle) < .0001 || total <= 0 ? 0 : (center / total - .5) * angle;
    const curved = Math.abs(angle) >= .0001 && total > 0;
    const radius = curved ? total / angle : 0;
    const cx = curved ? radius * Math.sin(theta) : center;
    const cy = curved ? radius * (1 - Math.cos(theta)) : 0;
    const cos = Math.cos(theta), sin = Math.sin(theta);
    const localX = -advance / 2 + position.xOffset, localY = -position.yOffset;
    const path = glyph.path.transform(cos, sin, sin, -cos,
      cx + cos * localX - sin * localY, cy + sin * localX + cos * localY);
    if (path.commands.length) paths.push(path);
    pen += advance + tracking;
  }
  if (!paths.length) throw new Error('Enter text with visible characters.');
  const boxes = paths.map(path => path.bbox);
  const minX = Math.min(...boxes.map(box => box.minX)), minY = Math.min(...boxes.map(box => box.minY));
  const width = Math.max(...boxes.map(box => box.maxX)) - minX;
  const height = Math.max(...boxes.map(box => box.maxY)) - minY;
  if (!(width > 0 && height > 0)) throw new Error('Text has no visible outline.');
  return {
    width: width / font.unitsPerEm * style.fontSize,
    height: height / font.unitsPerEm * style.fontSize,
    paths: paths.map(path => path.transform(100 / height, 0, 0, 100 / height, -minX * 100 / height, -minY * 100 / height).toSVG()),
  };
}

export async function buildTextOutline(layer: Pick<Layer, 'text' | 'textStyle'>) {
  return (await buildTextShape(layer)).paths;
}

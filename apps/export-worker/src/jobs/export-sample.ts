import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, extname, join, resolve } from 'node:path';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

type Garment = {
  sku: string;
  name: string;
  widthMm: number;
  heightMm: number;
  outlinePath: string;
  fill: string;
};

type Layer = {
  type: 'rect' | 'ellipse' | 'text';
  x: number;
  y: number;
  color: string;
  width?: number;
  height?: number;
  text?: string;
  fontSizeMm?: number;
  fontFamily?: string;
  pantoneReference?: string;
};

const templatesDir = resolve(__dirname, '../../src/templates');
const pointsPerMm = 72 / 25.4;

function colorChannels(hex: string): [number, number, number] {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`Invalid RGB color: ${hex}`);
  return [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255) as [number, number, number];
}

function escapeXml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function validateInputs(garment: Garment, layers: Layer[]): void {
  if (!Number.isFinite(garment.widthMm) || garment.widthMm <= 0 ||
      !Number.isFinite(garment.heightMm) || garment.heightMm <= 0 ||
      typeof garment.outlinePath !== 'string' || !Array.isArray(layers)) {
    throw new Error('Invalid sample garment or layer list');
  }
  colorChannels(garment.fill);
  for (const layer of layers) {
    colorChannels(layer.color);
    if (!['rect', 'ellipse', 'text'].includes(layer.type) ||
        !Number.isFinite(layer.x) || !Number.isFinite(layer.y)) {
      throw new Error('Invalid layer type or position');
    }
    if (layer.type === 'text') {
      if (typeof layer.text !== 'string' || !Number.isFinite(layer.fontSizeMm) || layer.fontSizeMm! <= 0)
        throw new Error('Invalid text layer');
    } else if (!Number.isFinite(layer.width) || !Number.isFinite(layer.height) ||
               layer.width! <= 0 || layer.height! <= 0) {
      throw new Error('Invalid shape dimensions');
    }
  }
}

async function copyNativeTemplate(extension: 'ai' | 'cdr', source: string | undefined, outputDir: string) {
  if (!source) return { status: 'not_provided' };
  if (extname(source).toLowerCase() !== `.${extension}`) {
    throw new Error(`Expected a .${extension} template`);
  }
  const filename = `template-fallback.${extension}`;
  await copyFile(resolve(source), join(outputDir, filename));
  return { status: 'copied_unchanged', file: filename, sourceName: basename(source) };
}

export async function exportSample(outputDir: string) {
  const garment = JSON.parse(await readFile(join(templatesDir, 'garment.json'), 'utf8')) as Garment;
  const layers = JSON.parse(await readFile(join(templatesDir, 'layers.json'), 'utf8')) as Layer[];
  validateInputs(garment, layers);
  await mkdir(outputDir, { recursive: true });

  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([garment.widthMm * pointsPerMm, garment.heightMm * pointsPerMm]);
  const height = garment.heightMm * pointsPerMm;
  page.drawSvgPath(garment.outlinePath, {
    x: 0, y: height, scale: pointsPerMm, color: rgb(...colorChannels(garment.fill)),
  });
  const svgParts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${garment.widthMm}mm" height="${garment.heightMm}mm" viewBox="0 0 ${garment.widthMm} ${garment.heightMm}">`,
    `<path d="${escapeXml(garment.outlinePath)}" fill="${garment.fill}"/>`,
  ];
  let textSubstituted = false;
  for (const layer of layers) {
    const color = rgb(...colorChannels(layer.color));
    const x = layer.x * pointsPerMm;
    const y = height - layer.y * pointsPerMm;
    if (layer.type === 'rect') {
      page.drawRectangle({ x, y: y - layer.height! * pointsPerMm,
        width: layer.width! * pointsPerMm, height: layer.height! * pointsPerMm, color });
      svgParts.push(`<rect x="${layer.x}" y="${layer.y}" width="${layer.width}" height="${layer.height}" fill="${layer.color}"/>`);
    } else if (layer.type === 'ellipse') {
      page.drawEllipse({ x: x + layer.width! * pointsPerMm / 2,
        y: y - layer.height! * pointsPerMm / 2,
        xScale: layer.width! * pointsPerMm / 2, yScale: layer.height! * pointsPerMm / 2, color });
      svgParts.push(`<ellipse cx="${layer.x + layer.width! / 2}" cy="${layer.y + layer.height! / 2}" rx="${layer.width! / 2}" ry="${layer.height! / 2}" fill="${layer.color}"/>`);
    } else {
      const text = layer.text!.replace(/[^\x20-\x7e]/g, '?');
      textSubstituted ||= text !== layer.text;
      page.drawText(text, { x, y, size: layer.fontSizeMm! * pointsPerMm, font, color });
      svgParts.push(`<text x="${layer.x}" y="${layer.y}" font-family="Helvetica, Arial, sans-serif" font-size="${layer.fontSizeMm}" fill="${layer.color}">${escapeXml(text)}</text>`);
    }
  }
  svgParts.push('</svg>');
  await writeFile(join(outputDir, 'sample.pdf'), await pdf.save());
  await writeFile(join(outputDir, 'sample.svg'), svgParts.join('\n'));
  const ai = await copyNativeTemplate('ai', process.env.AI_TEMPLATE_PATH, outputDir);
  const cdr = await copyNativeTemplate('cdr', process.env.CDR_TEMPLATE_PATH, outputDir);
  const report = {
    garmentSku: garment.sku,
    outputs: { pdf: 'sample.pdf', svg: 'sample.svg', ai, cdr },
    color: {
      mode: 'RGB',
      pantoneReferences: layers.flatMap((layer) => layer.pantoneReference ? [layer.pantoneReference] : []),
      limitation: 'Pantone references are metadata only. No spot colors or CMYK conversion are produced.',
    },
    fonts: {
      requested: [...new Set(layers.flatMap((layer) => layer.fontFamily ? [layer.fontFamily] : []))],
      rendered: 'Helvetica (PDF standard font; SVG uses a font-family fallback)',
      textSubstituted,
      limitation: 'Custom fonts are not embedded or outlined. Non-ASCII characters are replaced with ?.',
    },
    nativeTemplateLimitation: 'Native templates are copied unchanged. Artwork must be placed into them in the native application.',
  };
  await writeFile(join(outputDir, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  return report;
}

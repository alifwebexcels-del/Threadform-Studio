import type { ColorSpec } from './color-model';
import type { TextStyle } from './typography';

export const zones = [
  { id: 'front', name: 'Front Chest', view: 'Front', x: 190, y: 145, width: 140, height: 110, bleed: 3 },
  { id: 'back', name: 'Back', view: 'Back', x: 165, y: 145, width: 190, height: 210, bleed: 4 },
  { id: 'left', name: 'Left Sleeve', view: 'Front', x: 385, y: 120, width: 52, height: 48, bleed: 3 },
  { id: 'right', name: 'Right Sleeve', view: 'Front', x: 83, y: 120, width: 52, height: 48, bleed: 3 },
  { id: 'neck', name: 'Neck Label', view: 'Back', x: 223, y: 85, width: 74, height: 37, bleed: 2 },
] as const;

export type ZoneId = typeof zones[number]['id'];
export type ZoneGeometry = {
  x: number; y: number; width: number; height: number; bleed: number;
  maxLogoWidth: number; maxLogoHeight: number;
  view?: 'Front' | 'Back';
};

type ProductionZone = ZoneGeometry & { code: string; view: 'Front' | 'Back' };
const zoneCodes: Record<string, ZoneId> = {
  FRONT_CHEST: 'front', BACK: 'back', LEFT_SLEEVE: 'left', RIGHT_SLEEVE: 'right', NECK_LABEL: 'neck',
};

export function productionZoneSettings(input: ProductionZone[]): Design['zoneSettings'] {
  const result: NonNullable<Design['zoneSettings']> = {};
  for (const zone of input) {
    const id = zoneCodes[zone.code];
    if (!id) continue;
    const { x, y, width, height, bleed, maxLogoWidth, maxLogoHeight, view } = zone;
    if (![x, y, width, height, bleed, maxLogoWidth, maxLogoHeight].every(Number.isFinite) ||
      x < 0 || y < 0 || bleed < 0 || maxLogoWidth <= 0 || maxLogoHeight <= 0 ||
      maxLogoWidth > width - 2 * bleed || maxLogoHeight > height - 2 * bleed ||
      (view !== 'Front' && view !== 'Back')) continue;
    result[id] = { x, y, width, height, bleed, maxLogoWidth, maxLogoHeight, view };
  }
  return result;
}

export function constrainDesign(design: Design): Design {
  return { ...design, layers: Object.fromEntries(zones.map(zone => [
    zone.id, design.layers[zone.id].map(layer => clampLayer(layer, zone.id, design)),
  ])) as Design['layers'] };
}
export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
export type PrintMethod = string;
export type MethodRule = { maxColors: number; gradients: boolean; description: string };
export type ProductionMethod = { code: string; name: string; maxColors: number | null; gradients: boolean };
export const methodRules: Record<string, MethodRule> = {
  'Screen Print': { maxColors: 3, gradients: false, description: 'Up to 3 solid ink colors' },
  Embroidery: { maxColors: 6, gradients: false, description: 'Up to 6 thread colors' },
  Sublimation: { maxColors: Infinity, gradients: true, description: 'Full color and gradients' },
};

export function methodOptions(design: Pick<Design, 'methodSettings'>) {
  return design.methodSettings?.length ? design.methodSettings.map(method => ({
    id: method.code, name: method.name, maxColors: method.maxColors ?? Infinity, gradients: method.gradients,
    description: method.maxColors == null ? 'Full color' : `Up to ${method.maxColors} solid colors`,
  })) : Object.entries(methodRules).map(([id, rule]) => ({ id, name: id, ...rule }));
}

export function getMethodRule(design: Pick<Design, 'method' | 'methodSettings'>, method = design.method) {
  return methodOptions(design).find(option => option.id === method) ?? methodRules[method] ?? methodRules['Screen Print'];
}

export type Layer = {
  id: string;
  name: string;
  kind: 'text' | 'outline' | 'rect' | 'emblem' | 'image';
  imageSrc?: string;
  aspectRatio?: number;
  artworkFormat?: 'raster' | 'vector' | 'unknown';
  pixelWidth?: number;
  pixelHeight?: number;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  colorSpec?: ColorSpec;
  locked?: boolean;
  gradient: boolean;
  text?: string;
  textStyle?: Partial<TextStyle>;
  outlinePaths?: string[];
  outlineViewWidth?: number;
  strokeColor?: string;
  strokeWidth?: number;
};

export type Design = {
  id: string;
  name: string;
  templateId?: string;
  templateName?: string;
  templateSku?: string;
  brandSwatches?: { name: string; pantone: string; hex: string }[];
  zoneSettings?: Partial<Record<ZoneId, ZoneGeometry>>;
  methodSettings?: ProductionMethod[];
  garmentColor: string;
  method: PrintMethod;
  layers: Record<ZoneId, Layer[]>;
};

export function initialDesign(): Design {
  return {
    id: 'draft', name: 'Northline Tee', garmentColor: '#426759', method: 'Screen Print',
    layers: {
      front: [
        { id: 'emblem', name: 'Mountain emblem', kind: 'emblem', x: 31, y: 18, width: 78, height: 43, color: '#e8b86a', gradient: false },
        { id: 'wordmark', name: 'Wordmark', kind: 'text', text: 'NORTHLINE', x: 15, y: 67, width: 110, height: 17, color: '#f5ead5', gradient: false },
      ],
      back: [], left: [], right: [], neck: [],
    },
  };
}

export function getZone(id: ZoneId, design?: Pick<Design, 'zoneSettings'>) {
  const zone = zones.find(zone => zone.id === id)!;
  const settings = design?.zoneSettings?.[id];
  return { ...zone, maxLogoWidth: zone.width - 2 * zone.bleed,
    maxLogoHeight: zone.height - 2 * zone.bleed, ...settings };
}

export function availableZones(design: Pick<Design, 'zoneSettings'>) {
  return zones.filter(zone => !design.zoneSettings || !!design.zoneSettings[zone.id]);
}

export function clampLayer(layer: Layer, zoneId: ZoneId, settings?: Pick<Design, 'zoneSettings'>): Layer {
  const zone = getZone(zoneId, settings);
  const logo = layer.kind === 'image' || layer.kind === 'emblem';
  const maxWidth = Math.max(.001, Math.min(zone.width - 2 * zone.bleed, logo ? zone.maxLogoWidth : Infinity));
  const maxHeight = Math.max(.001, Math.min(zone.height - 2 * zone.bleed, logo ? zone.maxLogoHeight : Infinity));
  let width = Math.min(maxWidth, Math.max(Math.min(2, maxWidth), layer.width));
  let height = Math.min(maxHeight, Math.max(Math.min(2, maxHeight), layer.height));
  if (['image', 'text', 'outline'].includes(layer.kind) && layer.aspectRatio && layer.aspectRatio > 0) {
    const ratio = layer.aspectRatio;
    const requestedWidth = Math.max(layer.width, layer.height * ratio);
    width = Math.min(maxWidth, maxHeight * ratio, Math.max(Math.min(2, maxWidth, maxHeight * ratio), requestedWidth));
    height = width / ratio;
  }
  return { ...layer, width, height,
    x: Math.min(zone.width - zone.bleed - width, Math.max(zone.bleed, layer.x)),
    y: Math.min(zone.height - zone.bleed - height, Math.max(zone.bleed, layer.y)),
  };
}

export function fitTextLayer(layer: Layer, zoneId: ZoneId, design: Design, shape: { width: number; height: number }): Layer {
  if (!shape.width || !shape.height) return layer;
  const zone = getZone(zoneId, design);
  const scale = Math.min(1, (zone.width - 2 * zone.bleed) / shape.width,
    (zone.height - 2 * zone.bleed) / shape.height);
  return clampLayer({ ...layer, width: shape.width * scale, height: shape.height * scale,
    aspectRatio: shape.width / shape.height,
    textStyle: { ...layer.textStyle, fontSize: (layer.textStyle?.fontSize ?? 18) * scale },
  }, zoneId, design);
}

/** Resize in document units, keeping the opposite handle (or the center) anchored. */
export function resizeLayer(layer: Layer, zoneId: ZoneId, handle: ResizeHandle, dx: number, dy: number,
  free: boolean, fromCenter: boolean, settings?: Pick<Design, 'zoneSettings'>): Layer {
  const zone = getZone(zoneId, settings);
  const sx = handle.includes('w') ? -1 : handle.includes('e') ? 1 : 0;
  const sy = handle.includes('n') ? -1 : handle.includes('s') ? 1 : 0;
  const minX = zone.bleed, minY = zone.bleed;
  const maxX = zone.width - zone.bleed, maxY = zone.height - zone.bleed;
  if (layer.kind === 'image' || layer.kind === 'text' || layer.kind === 'outline') {
    const ratio = layer.aspectRatio || layer.width / layer.height;
    const ax = fromCenter || !sx ? layer.x + layer.width / 2 : sx < 0 ? layer.x + layer.width : layer.x;
    const ay = fromCenter || !sy ? layer.y + layer.height / 2 : sy < 0 ? layer.y + layer.height : layer.y;
    const roomX = fromCenter || !sx ? 2 * Math.min(ax - minX, maxX - ax) : sx < 0 ? ax - minX : maxX - ax;
    const roomY = fromCenter || !sy ? 2 * Math.min(ay - minY, maxY - ay) : sy < 0 ? ay - minY : maxY - ay;
    const limit = Math.max(.001, Math.min(roomX, roomY * ratio,
      layer.kind === 'image' ? zone.maxLogoWidth : Infinity,
      layer.kind === 'image' ? zone.maxLogoHeight * ratio : Infinity));
    const proposedW = layer.width + sx * dx * (fromCenter ? 2 : 1);
    const proposedH = layer.height + sy * dy * (fromCenter ? 2 : 1);
    const desired = !sx ? proposedH * ratio : !sy ? proposedW :
      Math.abs(proposedW / layer.width - 1) >= Math.abs(proposedH / layer.height - 1) ? proposedW : proposedH * ratio;
    const width = Math.min(limit, Math.max(Math.min(2, limit), desired));
    const height = width / ratio;
    return clampLayer({ ...layer, aspectRatio: ratio, width, height,
      ...(layer.kind === 'text' ? { textStyle: { ...layer.textStyle,
        fontSize: (layer.textStyle?.fontSize ?? 18) * height / layer.height } } : {}),
      x: fromCenter || !sx ? ax - width / 2 : sx < 0 ? ax - width : ax,
      y: fromCenter || !sy ? ay - height / 2 : sy < 0 ? ay - height : ay,
    }, zoneId, settings);
  }
  const anchorX = fromCenter ? layer.x + layer.width / 2 : sx < 0 ? layer.x + layer.width : layer.x;
  const anchorY = fromCenter ? layer.y + layer.height / 2 : sy < 0 ? layer.y + layer.height : layer.y;
  const limitW = !sx ? layer.width : fromCenter ? 2 * Math.min(anchorX - minX, maxX - anchorX) :
    sx < 0 ? anchorX - minX : maxX - anchorX;
  const limitH = !sy ? layer.height : fromCenter ? 2 * Math.min(anchorY - minY, maxY - anchorY) :
    sy < 0 ? anchorY - minY : maxY - anchorY;
  let width = sx ? layer.width + sx * dx * (fromCenter ? 2 : 1) : layer.width;
  let height = sy ? layer.height + sy * dy * (fromCenter ? 2 : 1) : layer.height;
  if (sx && sy && !free) {
    const ratio = layer.width / layer.height;
    if (Math.abs(width / layer.width - 1) >= Math.abs(height / layer.height - 1)) height = width / ratio;
    else width = height * ratio;
    const maxWidth = Math.min(limitW, limitH * ratio);
    const minWidth = Math.min(maxWidth, Math.max(2, 2 * ratio));
    width = Math.min(maxWidth, Math.max(minWidth, width));
    height = width / ratio;
  } else {
    width = Math.min(limitW, Math.max(2, width));
    height = Math.min(limitH, Math.max(2, height));
  }
  return clampLayer({ ...layer, width, height,
    x: !sx ? layer.x : fromCenter ? anchorX - width / 2 : sx < 0 ? anchorX - width : anchorX,
    y: !sy ? layer.y : fromCenter ? anchorY - height / 2 : sy < 0 ? anchorY - height : anchorY,
  }, zoneId, settings);
}

export function designColors(design: Design): string[] {
  return [...new Set(availableZones(design).flatMap(zone => design.layers[zone.id]
    .filter(layer => layer.kind !== 'image').flatMap(layer => [
      layer.color.toLowerCase(), ...(layer.strokeWidth ? [(layer.strokeColor ?? '#171d1a').toLowerCase()] : []),
    ])))];
}

export type SnapGuides = { x?: number; y?: number };

function nearest(value: number, targets: number[], threshold: number) {
  let result: number | undefined;
  let distance = threshold;
  for (const target of targets) {
    const delta = Math.abs(target - value);
    if (delta <= distance) { result = target; distance = delta; }
  }
  return result;
}

function snapTargets(design: Design, zoneId: ZoneId, layerId: string, axis: 'x' | 'y') {
  const zone = getZone(zoneId, design);
  const size = axis === 'x' ? zone.width : zone.height;
  const targets = [zone.bleed, size / 2, size - zone.bleed];
  for (const layer of design.layers[zoneId]) {
    if (layer.id === layerId) continue;
    const start = layer[axis], length = axis === 'x' ? layer.width : layer.height;
    targets.push(start, start + length / 2, start + length);
  }
  return targets;
}

function snapTarget(value: number, design: Design, zoneId: ZoneId, layerId: string, axis: 'x' | 'y') {
  const zone = getZone(zoneId, design);
  const size = axis === 'x' ? zone.width : zone.height;
  const grid = Math.round((value + zone[axis]) / 10) * 10 - zone[axis];
  const targets = snapTargets(design, zoneId, layerId, axis);
  if (grid >= 0 && grid <= size) targets.push(grid);
  return nearest(value, targets, 2);
}

export function snapMove(layer: Layer, zoneId: ZoneId, design: Design): { layer: Layer; guides: SnapGuides } {
  const guides: SnapGuides = {};
  const next = { ...layer };
  for (const axis of ['x', 'y'] as const) {
    const length = axis === 'x' ? layer.width : layer.height;
    let best = 2.01;
    for (const offset of [0, length / 2, length]) {
      const target = snapTarget(layer[axis] + offset, design, zoneId, layer.id, axis);
      if (target === undefined) continue;
      const distance = Math.abs(target - layer[axis] - offset);
      if (distance < best) {
        best = distance;
        next[axis] = target - offset;
        guides[axis] = target;
      }
    }
  }
  const clamped = clampLayer(next, zoneId, design);
  if (clamped.x !== next.x) delete guides.x;
  if (clamped.y !== next.y) delete guides.y;
  return { layer: clamped, guides };
}

export function snapResizeDelta(layer: Layer, zoneId: ZoneId, design: Design, handle: ResizeHandle, dx: number, dy: number) {
  const guides: SnapGuides = {};
  const result = { dx, dy, guides };
  for (const axis of ['x', 'y'] as const) {
    const negative = handle.includes(axis === 'x' ? 'w' : 'n');
    const positive = handle.includes(axis === 'x' ? 'e' : 's');
    if (!negative && !positive) continue;
    const edge = layer[axis] + (positive ? axis === 'x' ? layer.width : layer.height : 0);
    const delta = axis === 'x' ? dx : dy;
    const target = snapTarget(edge + delta, design, zoneId, layer.id, axis);
    if (target === undefined) continue;
    if (axis === 'x') result.dx = target - edge;
    else result.dy = target - edge;
    guides[axis] = target;
  }
  return result;
}

export function swapPalette(design: Design, first: string, second: string): Design {
  const a = first.toLowerCase(), b = second.toLowerCase();
  const specs = new Map<string, ColorSpec | undefined>();
  for (const zone of availableZones(design)) for (const layer of design.layers[zone.id]) {
    if (layer.kind !== 'image') specs.set(layer.color.toLowerCase(), layer.colorSpec);
  }
  const layers = Object.fromEntries(zones.map(zone => [zone.id, design.layers[zone.id].map(layer => {
    const color = layer.color.toLowerCase();
    if (layer.locked || layer.kind === 'image') return layer;
    const replace = (value: string) => value.toLowerCase() === a ? b : value.toLowerCase() === b ? a : value;
    const replacement = replace(color);
    return { ...layer, color: replacement,
      colorSpec: replacement === color ? layer.colorSpec : specs.get(replacement),
      ...(layer.strokeWidth ? { strokeColor: replace(layer.strokeColor ?? '#171d1a') } : {}) };
  })])) as Design['layers'];
  return { ...design, layers };
}

export function applyMethod(design: Design, method: PrintMethod): Design {
  const rule = getMethodRule(design, method);
  const colors = designColors(design).slice(0, rule.maxColors);
  const layers = Object.fromEntries(zones.map(zone => [zone.id, design.layers[zone.id].map(layer => ({
    ...layer,
    color: layer.kind === 'image' ? layer.color :
      colors.includes(layer.color.toLowerCase()) ? layer.color.toLowerCase() : colors[0] ?? '#ffffff',
    colorSpec: layer.kind === 'image' || colors.includes(layer.color.toLowerCase()) ? layer.colorSpec : undefined,
    strokeColor: layer.strokeWidth && !colors.includes((layer.strokeColor ?? '#171d1a').toLowerCase())
      ? colors[0] ?? '#ffffff' : layer.strokeColor,
    gradient: rule.gradients && layer.gradient,
  }))])) as Design['layers'];
  return { ...design, method, layers };
}

export type PrintWarning = { id: string; zone?: ZoneId; layerId?: string; message: string };

export function hasPrintRuleViolations(design: Design) {
  const rule = getMethodRule(design);
  return designColors(design).length > rule.maxColors ||
    (!rule.gradients && availableZones(design).some(zone =>
      design.layers[zone.id].some(layer => layer.gradient)));
}

export function printWarnings(design: Design): PrintWarning[] {
  const warnings: PrintWarning[] = [];
  const rule = getMethodRule(design);
  const colorCount = designColors(design).length;
  if (colorCount > rule.maxColors) warnings.push({
    id: 'color-limit', message: `${design.method} allows ${rule.maxColors} colors. Artwork uses ${colorCount} editable colors.`,
  });
  for (const zone of availableZones(design)) {
    for (const layer of design.layers[zone.id]) {
      const add = (code: string, message: string) => warnings.push({
        id: `${zone.id}-${layer.id}-${code}`, zone: zone.id, layerId: layer.id, message: `${layer.name}: ${message}`,
      });
      if (layer.gradient && !rule.gradients) add('gradient', 'Gradients are unavailable for this print method.');
      if (layer.kind !== 'image') continue;
      if (Number.isFinite(rule.maxColors)) add('colors', 'Confirm the artwork color count against the method limit.');
      if (layer.artworkFormat === 'raster') {
        add('raster', 'Raster artwork may need a vector version for production.');
        if (layer.pixelWidth && layer.pixelHeight && layer.width > 0 && layer.height > 0) {
          const dpi = Math.floor(Math.min(layer.pixelWidth * 25.4 / layer.width, layer.pixelHeight * 25.4 / layer.height));
          if (dpi < 300) add('dpi', `${dpi} DPI at this size. Aim for at least 300 DPI.`);
        } else add('dimensions', 'Resolution is unknown. Review the source dimensions.');
      } else if (layer.artworkFormat !== 'vector') {
        add('format', 'Artwork format and resolution are unknown. Review the source before printing.');
      }
    }
  }
  return warnings;
}

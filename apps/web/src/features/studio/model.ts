export const zones = [
  { id: 'front', name: 'Front Chest', view: 'Front', x: 190, y: 145, width: 140, height: 110, bleed: 3 },
  { id: 'back', name: 'Back', view: 'Back', x: 165, y: 145, width: 190, height: 210, bleed: 4 },
  { id: 'left', name: 'Left Sleeve', view: 'Front', x: 385, y: 120, width: 52, height: 48, bleed: 3 },
  { id: 'right', name: 'Right Sleeve', view: 'Front', x: 83, y: 120, width: 52, height: 48, bleed: 3 },
  { id: 'neck', name: 'Neck Label', view: 'Back', x: 223, y: 85, width: 74, height: 37, bleed: 2 },
] as const;

export type ZoneId = typeof zones[number]['id'];
export type PrintMethod = 'Screen Print' | 'Embroidery' | 'Sublimation';
export const methodRules: Record<PrintMethod, { maxColors: number; gradients: boolean; description: string }> = {
  'Screen Print': { maxColors: 3, gradients: false, description: 'Up to 3 solid ink colors' },
  Embroidery: { maxColors: 6, gradients: false, description: 'Up to 6 thread colors' },
  Sublimation: { maxColors: Infinity, gradients: true, description: 'Full color and gradients' },
};

export type Layer = {
  id: string;
  name: string;
  kind: 'text' | 'rect' | 'emblem';
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  gradient: boolean;
  text?: string;
};

export type Design = {
  id: string;
  name: string;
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

export function getZone(id: ZoneId) {
  return zones.find(zone => zone.id === id)!;
}

export function clampLayer(layer: Layer, zoneId: ZoneId): Layer {
  const zone = getZone(zoneId);
  const maxWidth = zone.width - 2 * zone.bleed;
  const maxHeight = zone.height - 2 * zone.bleed;
  const width = Math.min(maxWidth, Math.max(2, layer.width));
  const height = Math.min(maxHeight, Math.max(2, layer.height));
  return { ...layer, width, height,
    x: Math.min(zone.width - zone.bleed - width, Math.max(zone.bleed, layer.x)),
    y: Math.min(zone.height - zone.bleed - height, Math.max(zone.bleed, layer.y)),
  };
}

export function designColors(design: Design): string[] {
  return [...new Set(zones.flatMap(zone => design.layers[zone.id].map(layer => layer.color.toLowerCase())))];
}

export function applyMethod(design: Design, method: PrintMethod): Design {
  const rule = methodRules[method];
  const colors = designColors(design).slice(0, rule.maxColors);
  const layers = Object.fromEntries(zones.map(zone => [zone.id, design.layers[zone.id].map(layer => ({
    ...layer,
    color: colors.includes(layer.color.toLowerCase()) ? layer.color.toLowerCase() : colors[0] ?? '#ffffff',
    gradient: rule.gradients && layer.gradient,
  }))])) as Design['layers'];
  return { ...design, method, layers };
}

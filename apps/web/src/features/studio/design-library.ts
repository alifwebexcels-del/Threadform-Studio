import { initialDesign, type Design } from './model';

export const designStorageKey = 'apparel-studio-designs-v1';
export type CuratedDesign = {
  id: string; name: string; templateId: string; templateName: string; templateSku: string;
  garmentColor: string; artwork: { text: string; inkColor: string; emblem: boolean };
};

export function fromCuratedDesign(item: CuratedDesign): Design {
  const design = initialDesign();
  design.layers.front = [];
  if (item.artwork.emblem) design.layers.front.push({
    id: 'emblem', name: 'Emblem', kind: 'emblem', x: 35, y: 12, width: 70, height: 38,
    color: item.artwork.inkColor, gradient: false,
  });
  if (item.artwork.text) design.layers.front.push({
    id: 'wordmark', name: item.artwork.text, kind: 'text', text: item.artwork.text,
    x: 15, y: 65, width: 110, height: 17, color: item.artwork.inkColor, gradient: false,
  });
  return { ...design, id: 'draft', name: item.name, templateId: item.templateId,
    templateName: item.templateName, templateSku: item.templateSku, garmentColor: item.garmentColor };
}

export function readDesignLibrary(): Design[] {
  const parsed: unknown = JSON.parse(localStorage.getItem(designStorageKey) ?? '[]');
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((item): item is Design => !!item && typeof item.id === 'string' &&
    typeof item.name === 'string' && typeof item.method === 'string' && typeof item.garmentColor === 'string' &&
    ['front', 'back', 'left', 'right', 'neck'].every(zone => Array.isArray(item.layers?.[zone])));
}

'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react';
import Link from 'next/link';
import type { GalleryTemplate } from '../gallery/gallery-domain';
import { BrandKitPicker, type AppliedKit } from '../profiles/brand-kit-picker';
import { Canvas } from './canvas';
import { ColorPicker } from './color-picker';
import { TextControls, TextStrokeControls } from './text-controls';
import { designStorageKey as storageKey, fromCuratedDesign, readDesignLibrary, type CuratedDesign } from './design-library';
import { BrandMark, Icon, ZoneGlyph, type IconName } from './icons';
import {
  applyMethod, availableZones, clampLayer, constrainDesign, designColors, fitTextLayer, getZone, initialDesign,
  getMethodRule, hasPrintRuleViolations, methodOptions, printWarnings, productionZoneSettings, resizeLayer,
  snapMove, snapResizeDelta, swapPalette, zones,
  type Design, type Layer, type PrintMethod, type ResizeHandle, type SnapGuides, type ZoneId,
} from './model';

type History = { past: Design[]; present: Design; future: Design[] };
type Dialog = 'save' | 'clone' | 'brand' | 'logo' | null;
const garmentColors = [
  { name: 'Forest', value: '#426759' }, { name: 'Ink', value: '#303d50' },
  { name: 'Sand', value: '#c4a987' }, { name: 'Clay', value: '#a76752' },
  { name: 'Black', value: '#303332' }, { name: 'White', value: '#e5e3db' },
];

function IconButton({ icon, label, active, disabled, onClick }: {
  icon: IconName; label: string; active?: boolean; disabled?: boolean; onClick: () => void;
}) {
  return <button type="button" className={`icon-button ${active ? 'is-active' : ''}`} title={label}
    aria-label={label} aria-pressed={active === undefined ? undefined : active} disabled={disabled} onClick={onClick}>
    <Icon name={icon} />
  </button>;
}

function PaletteSwap({ design, swap }: { design: Design; swap: (a: string, b: string) => void }) {
  const colors = designColors(design);
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const a = colors.includes(first) ? first : colors[0] ?? '';
  const b = colors.includes(second) && second !== a ? second : colors.find(color => color !== a) ?? '';
  return <div className="palette-swap">
    <div className="section-label">Swap palette colors</div>
    <div className="palette-swap-fields">
      <label className="field-label">From<select value={a} onChange={event => setFirst(event.target.value)}>
        {colors.map(color => <option key={color} value={color}>{color}</option>)}
      </select></label>
      <label className="field-label">With<select value={b} onChange={event => setSecond(event.target.value)}>
        {colors.filter(color => color !== a).map(color => <option key={color} value={color}>{color}</option>)}
      </select></label>
    </div>
    <button type="button" className="button secondary" disabled={!a || !b || a === b} onClick={() => swap(a, b)}>Swap colors</button>
  </div>;
}

function pointOnCanvas(svg: SVGSVGElement | null, x: number, y: number) {
  if (!svg) return null;
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  return new DOMPoint(x, y).matrixTransform(matrix.inverse());
}

function imageDimensions(src: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const image = new window.Image();
    image.onload = () => image.naturalWidth && image.naturalHeight
      ? resolve({ width: image.naturalWidth, height: image.naturalHeight }) : reject(new Error('Artwork has no dimensions.'));
    image.onerror = () => reject(new Error('Unable to load artwork preview.'));
    image.src = src;
  });
}

async function logoLayer(src: string, name: string, zoneId: ZoneId, design: Design, mime?: string): Promise<Layer> {
  const dimensions = await imageDimensions(src);
  const ratio = dimensions.width / dimensions.height;
  const zone = getZone(zoneId, design);
  const width = Math.min(zone.maxLogoWidth, zone.maxLogoHeight * ratio) * .8;
  const height = width / ratio;
  return clampLayer({ id: crypto.randomUUID(), name, kind: 'image', imageSrc: src, aspectRatio: ratio,
    artworkFormat: mime === 'image/png' ? 'raster' : mime === 'image/svg+xml' ? 'vector' : 'unknown',
    pixelWidth: mime === 'image/png' ? dimensions.width : undefined,
    pixelHeight: mime === 'image/png' ? dimensions.height : undefined,
    x: (zone.width - width) / 2, y: (zone.height - height) / 2, width, height,
    color: '#ffffff', gradient: false }, zoneId, design);
}

export function Studio() {
  const [history, setHistory] = useState<History>(() => ({ past: [], present: initialDesign(), future: [] }));
  const [zoneId, setZoneId] = useState<ZoneId>('front');
  const [selectedId, setSelectedId] = useState<string | null>('wordmark');
  const [unit, setUnit] = useState<'cm' | 'in'>('cm');
  const [grid, setGrid] = useState(true);
  const [snapping, setSnapping] = useState(true);
  const [showSizes, setShowSizes] = useState(true);
  const [guides, setGuides] = useState<SnapGuides>({});
  const [ruler, setRuler] = useState(true);
  const [background, setBackground] = useState(true);
  const [zoom, setZoom] = useState(100);
  const [resetView, setResetView] = useState(0);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [dialogName, setDialogName] = useState('');
  const [dialogColor, setDialogColor] = useState('#426759');
  const [saved, setSaved] = useState<Design[]>([]);
  const [notice, setNotice] = useState('');
  const [opening, setOpening] = useState(true);
  const [openError, setOpenError] = useState('');
  const [preview, setPreview] = useState<Design | null>(null);
  const previewRef = useRef<Design | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ design: Design; layer: Layer; zone: ZoneId; x: number; y: number; pointer: number; handle?: ResizeHandle } | null>(null);
  const design = preview ?? history.present;
  const zone = getZone(zoneId, design);
  const selected = design.layers[zoneId].find(layer => layer.id === selectedId) ?? design.layers[zoneId][0];
  const rule = getMethodRule(design);
  const warnings = printWarnings(design);
  const isSaved = saved.some(item => JSON.stringify(item) === JSON.stringify(history.present));
  const scale = unit === 'cm' ? 10 : 25.4;

  const measureText = useCallback((targetZone: ZoneId, measured: Layer, shape: { width: number; height: number }) => {
    if (!shape.width || !shape.height) return;
    setHistory(old => {
      const layer = old.present.layers[targetZone].find(item => item.id === measured.id);
      if (!layer || layer.kind !== 'text' || layer.text !== measured.text ||
        JSON.stringify(layer.textStyle) !== JSON.stringify(measured.textStyle)) return old;
      const fitted = fitTextLayer(layer, targetZone, old.present, shape);
      if (Math.abs(fitted.width - layer.width) < .001 && Math.abs(fitted.height - layer.height) < .001 &&
        Math.abs(fitted.x - layer.x) < .001 && Math.abs(fitted.y - layer.y) < .001) return old;
      return { ...old, present: { ...old.present, layers: { ...old.present.layers,
        [targetZone]: old.present.layers[targetZone].map(item => item.id === layer.id ? fitted : item) } } };
    });
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const templateId = params.get('template');
    const designId = params.get('design');
    const mine = params.get('mine');
    const abort = new AbortController();
    async function open() {
        if (mine) {
          const saved = readDesignLibrary().find(item => item.id === mine);
          if (!saved) throw new Error('This saved design was not found in this browser.');
          if (abort.signal.aborted) return;
          const next = constrainDesign(saved);
          const first = availableZones(next)[0]?.id ?? 'front';
          setHistory({ past: [], present: next, future: [] });
          setZoneId(first);
          setSelectedId(next.layers[first][0]?.id ?? null);
          return;
        }
        let base: Design;
        if (designId) {
          const response = await fetch('/api/studio-designs', { cache: 'no-store', signal: abort.signal });
          if (!response.ok) throw new Error('Unable to load published designs.');
          const items = await response.json() as CuratedDesign[];
          const item = items.find(t => t.id === designId);
          if (!item) throw new Error('This published design is unavailable.');
          base = fromCuratedDesign(item);
        } else {
          const response = await fetch('/api/gallery', { cache: 'no-store', signal: abort.signal });
          if (!response.ok) throw new Error('Unable to load the selected template.');
          const items = await response.json() as GalleryTemplate[];
          const item = items.find(t => t.id === templateId);
          if (!item) throw new Error('This template is unavailable.');
          base = { ...initialDesign(), templateId: item.id, templateName: item.name, templateSku: item.sku,
            name: `${item.name} design`, layers: { front: [], back: [], left: [], right: [], neck: [] } };
        }
        if (!base.templateId) throw new Error('This design has no garment template.');
        const production = await fetch(`/api/template-production/${encodeURIComponent(base.templateId)}`, {
          cache: 'no-store', signal: abort.signal,
        });
        if (!production.ok) throw new Error('Unable to load template placement limits.');
        const productionData = await production.json() as {
          zones: Parameters<typeof productionZoneSettings>[0];
          methods: NonNullable<Design['methodSettings']>;
        };
        const settings = productionZoneSettings(productionData.zones);
        const available = availableZones({ zoneSettings: settings });
        if (!available.length) throw new Error('This template has no supported placement zones.');
        if (!available.some(zone => zone.id === 'front')) setZoneId(available[0].id);
        if (!abort.signal.aborted) {
          const next = constrainDesign({ ...base,
          zoneSettings: settings, methodSettings: productionData.methods,
          method: productionData.methods.some(method => method.code === base.method)
            ? base.method : productionData.methods[0]?.code ?? base.method });
          setHistory({ past: [], present: next, future: [] });
          const first = available.some(zone => zone.id === 'front') ? 'front' : available[0].id;
          setZoneId(first);
          setSelectedId(next.layers[first][0]?.id ?? null);
        }
    }
    void open().catch(e => {
      if (!abort.signal.aborted) setOpenError(e instanceof Error ? e.message : 'Unable to open the design.');
    }).finally(() => { if (!abort.signal.aborted) setOpening(false); });
    return () => abort.abort();
  }, []);

  useEffect(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
      if (Array.isArray(parsed)) setSaved(parsed.filter(item =>
        item && typeof item.id === 'string' && typeof item.name === 'string' &&
        typeof item.method === 'string' && methodOptions(item).some(option => option.id === item.method) &&
        typeof item.garmentColor === 'string' &&
        zones.every(z => Array.isArray(item.layers?.[z.id]))));
    } catch { setNotice('Saved designs could not be loaded from this browser.'); }
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const commit = useCallback((next: Design) => {
    setHistory(old => JSON.stringify(old.present) === JSON.stringify(next) ? old :
      { past: [...old.past.slice(-49), old.present], present: next, future: [] });
  }, []);
  const undo = useCallback(() => setHistory(old => {
    if (!old.past.length) return old;
    return { past: old.past.slice(0, -1), present: old.past[old.past.length - 1], future: [old.present, ...old.future] };
  }), []);
  const redo = useCallback(() => setHistory(old => {
    if (!old.future.length) return old;
    return { past: [...old.past, old.present], present: old.future[0], future: old.future.slice(1) };
  }), []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') { setDialog(null); return; }
      const key = event.key.toLowerCase();
      if (dialog || !(event.ctrlKey || event.metaKey) || (key !== 'z' && key !== 'y')) return;
      const target = event.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      event.preventDefault();
      if (event.shiftKey || key === 'y') redo(); else undo();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, undo, redo]);

  function updateLayer(id: string, changes: Partial<Layer>, base = history.present, targetZone = zoneId) {
    const layers = base.layers[targetZone].map(layer => {
      if (layer.id !== id || layer.locked) return layer;
      const adjusted = { ...layer, ...changes };
      if (changes.color && !changes.colorSpec) adjusted.colorSpec = undefined;
      if ((layer.kind === 'image' || layer.kind === 'outline') && layer.aspectRatio) {
        if (changes.width !== undefined) adjusted.height = changes.width / layer.aspectRatio;
        if (changes.height !== undefined) adjusted.width = changes.height * layer.aspectRatio;
      }
      return clampLayer(adjusted, targetZone, base);
    });
    const next = { ...base, layers: { ...base.layers, [targetZone]: layers } };
    const limits = getMethodRule(next);
    if (changes.gradient && !limits.gradients) {
      setNotice('Gradients are unavailable for this print method.');
      return;
    }
    if (designColors(next).length > limits.maxColors && designColors(next).length >= designColors(base).length) {
      setNotice(`${next.method} allows up to ${limits.maxColors} colors.`);
      return;
    }
    commit(next);
  }

  function chooseZone(id: ZoneId) {
    setZoneId(id);
    setSelectedId(history.present.layers[id][0]?.id ?? null);
  }

  function addLayer(kind: Layer['kind']) {
    const id = crypto.randomUUID();
    const layer = clampLayer({
      id, kind, name: kind === 'text' ? 'Text layer' : kind === 'rect' ? 'Rectangle' : 'Emblem',
      text: kind === 'text' ? '' : undefined,
      textStyle: kind === 'text' ? { fontSize: 18 } : undefined,
      x: zone.width * .2, y: zone.height * .3, width: kind === 'text' ? 12 : Math.min(65, zone.width * .6),
      height: kind === 'text' ? Math.min(14, zone.height * .35) : Math.min(35, zone.height * .55),
      color: designColors(history.present)[0] ?? '#f5ead5', gradient: false,
    }, zoneId, history.present);
    commit({ ...history.present, layers: { ...history.present.layers, [zoneId]: [...history.present.layers[zoneId], layer] } });
    setSelectedId(id);
  }

  function removeLayer() {
    if (!selected || selected.locked) return;
    const remaining = history.present.layers[zoneId].filter(layer => layer.id !== selected.id);
    commit({ ...history.present, layers: { ...history.present.layers, [zoneId]: remaining } });
    setSelectedId(remaining[0]?.id ?? null);
  }

  function toggleLock(layer: Layer) {
    const layers = history.present.layers[zoneId].map(item =>
      item.id === layer.id ? { ...item, locked: !item.locked } : item);
    commit({ ...history.present, layers: { ...history.present.layers, [zoneId]: layers } });
  }

  function swapColors(a: string, b: string) {
    commit(swapPalette(history.present, a, b));
    setNotice('Palette colors swapped. Locked layers and imported artwork were left unchanged.');
  }
  async function applyBrandKit(kit: AppliedKit, targetZone?: ZoneId) {
    const next = { ...history.present, brandSwatches: kit.swatches,
      layers: { ...history.present.layers } };
    const placements = targetZone
      ? [[targetZone, kit.logo ?? kit.neckLabel, 'Brand logo', kit.logo ? kit.logoMime : kit.neckLabelMime] as const]
      : [['front', kit.logo, 'Brand logo', kit.logoMime] as const,
        ['neck', kit.neckLabel, 'Neck label', kit.neckLabelMime] as const];
    if (targetZone && !placements[0][1]) {
      setNotice('This brand kit has no artwork to place.');
      return;
    }
    try {
      for (const [destination, src, name, mime] of placements) {
        if (!src || !availableZones(next).some(zone => zone.id === destination)) continue;
        const layer = await logoLayer(src, name, destination, next, mime);
        next.layers[destination] = [...next.layers[destination], layer];
      }
      commit(next);
      if (targetZone) setSelectedId(next.layers[targetZone].at(-1)?.id ?? null);
      setDialog(null);
      setNotice(targetZone ? `Logo placed in ${getZone(targetZone).name}.` : `${kit.name} applied to the design.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Unable to place artwork.');
    }
  }

  function layerDown(event: PointerEvent<SVGGElement>, targetZone: ZoneId, layer: Layer) {
    if (event.button !== 0) return;
    event.stopPropagation();
    const point = pointOnCanvas(svgRef.current, event.clientX, event.clientY);
    if (!point) return;
    setZoneId(targetZone);
    setSelectedId(layer.id);
    if (layer.locked) return;
    drag.current = { design: history.present, layer, zone: targetZone, x: point.x, y: point.y, pointer: event.pointerId };
    svgRef.current?.setPointerCapture(event.pointerId);
  }

  function resizeDown(event: PointerEvent<SVGRectElement>, targetZone: ZoneId, layer: Layer, handle: ResizeHandle) {
    if (event.button !== 0 || layer.locked) return;
    event.stopPropagation();
    const point = pointOnCanvas(svgRef.current, event.clientX, event.clientY);
    if (!point) return;
    setZoneId(targetZone); setSelectedId(layer.id);
    drag.current = { design: history.present, layer, zone: targetZone, x: point.x, y: point.y,
      pointer: event.pointerId, handle };
    svgRef.current?.setPointerCapture(event.pointerId);
  }

  function layerMove(event: PointerEvent<SVGSVGElement>) {
    const current = drag.current;
    if (!current || event.pointerId !== current.pointer) return;
    const point = pointOnCanvas(svgRef.current, event.clientX, event.clientY);
    if (!point) return;
    const dx = point.x - current.x, dy = point.y - current.y;
    let moved: Layer;
    if (current.handle) {
      const delta = snapping && !event.altKey
        ? snapResizeDelta(current.layer, current.zone, current.design, current.handle, dx, dy)
        : { dx, dy, guides: {} };
      moved = resizeLayer(current.layer, current.zone, current.handle, delta.dx, delta.dy, event.shiftKey, event.altKey, current.design);
      const aligned: SnapGuides = {};
      if (delta.guides.x !== undefined && [moved.x, moved.x + moved.width].some(x => Math.abs(x - delta.guides.x!) < .01))
        aligned.x = delta.guides.x;
      if (delta.guides.y !== undefined && [moved.y, moved.y + moved.height].some(y => Math.abs(y - delta.guides.y!) < .01))
        aligned.y = delta.guides.y;
      setGuides(aligned);
    } else {
      const candidate = clampLayer({ ...current.layer, x: current.layer.x + dx, y: current.layer.y + dy }, current.zone, current.design);
      const result = snapping ? snapMove(candidate, current.zone, current.design) : { layer: candidate, guides: {} };
      moved = result.layer;
      setGuides(result.guides);
    }
    const next = { ...current.design, layers: { ...current.design.layers,
      [current.zone]: current.design.layers[current.zone].map(layer => layer.id === moved.id ? moved : layer) } };
    previewRef.current = next;
    setPreview(next);
  }

  function layerUp(event: PointerEvent<SVGSVGElement>) {
    if (!drag.current || event.pointerId !== drag.current.pointer) return;
    if (event.type !== 'pointercancel' && previewRef.current) commit(previewRef.current);
    drag.current = null;
    setGuides({});
    previewRef.current = null;
    setPreview(null);
    if (svgRef.current?.hasPointerCapture(event.pointerId)) svgRef.current.releasePointerCapture(event.pointerId);
  }

  function openSave(kind: 'save' | 'clone') {
    if (hasPrintRuleViolations(history.present)) {
      setNotice('Resolve the print-method color and gradient limits before saving.');
      return;
    }
    setDialogName(kind === 'clone' ? `${history.present.name} copy` : history.present.name);
    setDialogColor(history.present.garmentColor);
    setDialog(kind);
  }

  function persist(event: FormEvent) {
    event.preventDefault();
    const name = dialogName.trim();
    if (!name || (dialog !== 'save' && dialog !== 'clone')) return;
    const next: Design = { ...history.present, id: dialog === 'clone' || history.present.id === 'draft'
      ? crypto.randomUUID() : history.present.id, name, garmentColor: dialogColor };
    const collection = [...saved.filter(item => item.id !== next.id), next];
    try {
      localStorage.setItem(storageKey, JSON.stringify(collection));
      setSaved(collection);
      setHistory(old => dialog === 'clone' ? { past: [], present: next, future: [] } : ({
        past: old.past.map(item => ({ ...item, id: next.id })),
        present: next,
        future: [],
      }));
      setNotice(dialog === 'clone' ? 'Colorway copy saved to My Designs.' : 'Design saved to My Designs.');
      setDialog(null);
    } catch { setNotice('Unable to save. Browser storage may be full or unavailable.'); }
  }

  function changeMethod(method: PrintMethod) {
    const next = applyMethod(history.present, method);
    if (zones.some(zone => history.present.layers[zone.id].some((layer, index) =>
      layer.locked && (layer.color !== next.layers[zone.id][index].color ||
        layer.gradient !== next.layers[zone.id][index].gradient ||
        layer.strokeColor !== next.layers[zone.id][index].strokeColor)))) {
      setNotice('Unlock affected layers before changing their print settings.');
      return;
    }
    if (JSON.stringify(next.layers) !== JSON.stringify(history.present.layers)) {
      if (!window.confirm('This method will adjust editable colors or remove gradients. Continue?')) return;
      setNotice('Artwork adjusted to fit the selected print method.');
    }
    commit(next);
  }

  if (opening) return <main className="gallery-workspace" role="status">Opening design…</main>;
  if (openError) return <main className="gallery-workspace">
    <section className="panel gallery-empty" role="alert"><h1>Unable to open design</h1><p>{openError}</p>
      <div className="inline-actions"><Link className="button primary" href="/gallery">Apparel gallery</Link>
        <Link className="button secondary" href="/my-designs">My designs</Link></div>
    </section>
  </main>;
  return <div className="studio-shell">
    <header className="topbar">
      <div className="brand"><BrandMark /><span>Threadform <b>Studio</b></span></div>
      <div className="top-divider" />
      <nav className="top-nav" aria-label="Workspace navigation">
        <Link className="nav-current" href="/gallery">Apparel gallery</Link>
        <Link href="/my-designs"><Icon name="folder" size={16}/> My designs</Link>
        <Link href="/profile">Profile</Link>
        <Link href="/orders">Orders</Link>
        <a href={process.env.NEXT_PUBLIC_ADMIN_URL ?? 'http://localhost:3001'}>Admin</a>
      </nav>
      <div className="top-actions">
        <button className="button secondary" onClick={() => openSave('clone')}><Icon name="copy" size={16}/> Save as</button>
        <button className="button primary" onClick={() => openSave('save')}><Icon name="save" size={16}/> Save design</button>
      </div>
    </header>
    <main className="workspace">
      <div className="workspace-heading">
        <div><div className="eyebrow"><span className="eyebrow-line"/> Workspace</div>
          <h1>Apparel studio</h1><p>Customize artwork, placement and print settings.</p></div>
        <div className="design-state"><span className={isSaved ? 'state-dot saved' : 'state-dot'} />
          {isSaved ? 'Saved design' : 'Unsaved changes'}</div>
      </div>
      <div className="studio-layout">
        <aside className="panel setup-panel">
          <div className="panel-heading"><Icon name="sliders"/><h2>Design setup</h2></div>
          <div className="panel-section">
            <div className="section-label">Garment</div>
            <div className="garment-card"><span className="garment-icon"><ZoneGlyph zone="front"/></span>
              <div><strong>{design.templateName ?? 'Classic T-shirt'}</strong><small>{design.templateSku ?? 'Sample template'}</small></div></div>
            <Link href="/gallery" className="gallery-change-link">Browse apparel gallery</Link>
            <div className="field-label spaced">Garment color</div>
            <div className="swatches">
              {garmentColors.map(color => <button key={color.value} type="button" title={color.name}
                aria-label={`${color.name} garment color`} aria-pressed={design.garmentColor === color.value}
                className={`swatch ${design.garmentColor === color.value ? 'chosen' : ''}`}
                style={{ backgroundColor: color.value }}
                onClick={() => commit({ ...history.present, garmentColor: color.value })} />)}
            </div>
            <div className="color-caption">{garmentColors.find(c => c.value === design.garmentColor)?.name ?? 'Custom color'}</div>
            <button className="button secondary brand-kit-button" onClick={() => setDialog('brand')}>Apply brand kit</button>
          </div>
          <div className="panel-section">
            <div className="section-label">Placement zones <span className="count-badge">{availableZones(design).length}</span></div>
            <div className="zone-list">
              {availableZones(design).map(item => <button key={item.id} className={`zone-button ${zoneId === item.id ? 'selected' : ''}`}
                onClick={() => chooseZone(item.id)} aria-pressed={zoneId === item.id}>
                <span className="zone-glyph"><ZoneGlyph zone={item.id}/></span><span>{item.name}</span>
                {design.layers[item.id].length > 0 && <small>{design.layers[item.id].length}</small>}
              </button>)}
            </div>
          </div>
          <div className="panel-section last-section">
            <div className="section-label">Print method</div>
            <select value={design.method} onChange={event => changeMethod(event.target.value as PrintMethod)}>
              {methodOptions(design).map(method => <option key={method.id} value={method.id}>{method.name}</option>)}
            </select>
            <div className="method-note"><Icon name="palette" size={16}/><span>{rule.description}. {rule.gradients ? 'Gradients enabled.' : 'Gradients disabled.'}</span></div>
          </div>
        </aside>
        <section className="panel canvas-panel" aria-label="Design canvas">
          <div className="canvas-heading"><div className="canvas-title"><h2>Design canvas</h2><span>{design.name}</span></div>
            <div className="view-switch" aria-label="Garment view">
              {(['Front', 'Back'] as const).map(view => {
                const target = availableZones(design).find(item => getZone(item.id, design).view === view);
                return <button key={view} className={zone.view === view ? 'selected' : ''}
                  disabled={!target} aria-pressed={zone.view === view} onClick={() => { if (target) chooseZone(target.id); }}>{view}</button>;
              })}
            </div></div>
          <div className="canvas-toolbar">
            <div className="toolbar-group">
              <IconButton icon="undo" label="Undo" disabled={!history.past.length} onClick={undo}/>
              <IconButton icon="redo" label="Redo" disabled={!history.future.length} onClick={redo}/>
            </div>
            <div className="toolbar-group">
              <IconButton icon="grid" label="Toggle grid" active={grid} onClick={() => setGrid(!grid)}/>
              <IconButton icon="ruler" label="Toggle ruler" active={ruler} onClick={() => setRuler(!ruler)}/>
              <IconButton icon="shirt" label="Toggle garment background" active={background} onClick={() => setBackground(!background)}/>
              <IconButton icon="snap" label="Toggle snapping" active={snapping} onClick={() => setSnapping(!snapping)}/>
              <IconButton icon="dimensions" label="Toggle size overlays" active={showSizes} onClick={() => setShowSizes(!showSizes)}/>
            </div>
            <div className="unit-switch" aria-label="Measurement units">
              {(['cm', 'in'] as const).map(value => <button key={value} className={unit === value ? 'selected' : ''}
                aria-pressed={unit === value} onClick={() => setUnit(value)}>{value}</button>)}
            </div>
          </div>
          <Canvas design={design} zoneId={zoneId} selectedId={selected?.id ?? null} unit={unit} grid={grid} ruler={ruler}
            onTextMeasure={measureText}
            showSizes={showSizes} guides={guides}
            background={background} zoom={zoom} resetView={resetView} svgRef={svgRef} onLayerDown={layerDown} onResizeDown={resizeDown} onMove={layerMove} onUp={layerUp}/>
          <div className="canvas-footer"><span title="Drag corners to scale proportionally. Hold Shift for free scaling or Alt to scale from the center. Drag empty space when zoomed to pan."><i className="safe-key"/> Drag handles to scale</span>
            <div className="zoom-control"><IconButton icon="minus" label="Zoom out" disabled={zoom <= 50} onClick={() => setZoom(z => z - 25)}/>
              <button className="zoom-reset" title="Reset zoom and position" onClick={() => { setZoom(100); setResetView(v => v + 1); }}>{zoom}%</button><IconButton icon="plus" label="Zoom in" disabled={zoom >= 400} onClick={() => setZoom(z => z + 25)}/></div>
          </div>
        </section>
        <aside className="panel inspector-panel">
          <div className="panel-heading"><Icon name="layers"/><h2>Artwork</h2></div>
          <div className="panel-section">
            <div className="section-label">Active placement</div>
            <div className="active-zone-name">{zone.name}</div>
            <div className="zone-dimensions">{(zone.width / scale).toFixed(1)} × {(zone.height / scale).toFixed(1)} {unit} · {zone.bleed / scale < 1 ? (zone.bleed / scale).toFixed(2) : zone.bleed / scale} {unit} margin</div>
            <div className="add-tools">
              <button onClick={() => addLayer('text')}><Icon name="text" size={16}/> Text</button>
              <button onClick={() => addLayer('rect')}><Icon name="shape" size={16}/> Shape</button>
              <button onClick={() => addLayer('emblem')}><Icon name="plus" size={16}/> Emblem</button>
            </div>
            <button className="button secondary brand-kit-button" onClick={() => setDialog('logo')}>
              <Icon name="image" size={16}/> Place brand logo in this zone
            </button>
            <div className="color-caption">
              Max logo {(zone.maxLogoWidth / scale).toFixed(1)} × {(zone.maxLogoHeight / scale).toFixed(1)} {unit}
            </div>
          </div>
          <div className="panel-section">
            <div className="section-label">Layers <span className="count-badge">{design.layers[zoneId].length}</span></div>
            <div className="layer-list">
              {design.layers[zoneId].length === 0 && <div className="empty-note">Add artwork to this zone.</div>}
              {[...design.layers[zoneId]].reverse().map(layer => <div key={layer.id} className="layer-list-item">
                <button className={`layer-row ${selected?.id === layer.id ? 'selected' : ''}`}
                  onClick={() => setSelectedId(layer.id)} aria-pressed={selected?.id === layer.id}>
                  <span className="layer-thumb" style={{ color: layer.color }}><Icon name={layer.kind === 'text' ? 'text' : 'shape'} size={15}/></span>
                  <span>{layer.name}</span><i style={{ backgroundColor: layer.color }}/>
                </button>
                <button className="layer-lock" type="button" aria-label={`${layer.locked ? 'Unlock' : 'Lock'} ${layer.name}`}
                  aria-pressed={!!layer.locked} title={layer.locked ? 'Unlock layer' : 'Lock layer'} onClick={() => toggleLock(layer)}>
                  <Icon name={layer.locked ? 'lock' : 'unlock'} size={16}/>
                </button>
              </div>)}
            </div>
          </div>
          <div className="panel-section"><PaletteSwap design={design} swap={swapColors}/></div>
          <div className="panel-section print-quality">
            <div className="section-label">Print checks <span className="count-badge">{warnings.length}</span></div>
            {hasPrintRuleViolations(design) && <button className="button secondary brand-kit-button"
              onClick={() => changeMethod(design.method)}>Fit editable artwork to method</button>}
            {warnings.length ? <ul className="print-warnings">{warnings.map(warning => (
              <li key={warning.id}>
                <span>{warning.message}</span>
                {warning.zone && <button type="button" onClick={() => {
                  if (warning.zone) chooseZone(warning.zone);
                  setSelectedId(warning.layerId ?? null);
                }}>Review layer</button>}
              </li>
            ))}</ul> : <div className="color-caption">No print warnings detected.</div>}
          </div>
          {selected && <div className="panel-section last-section">
            <div className="section-label">Layer properties <IconButton icon="trash" label="Delete selected layer" disabled={!!selected.locked} onClick={removeLayer}/></div>
            {selected.locked && <p className="color-caption">Layer locked. Unlock it in the layer list to edit.</p>}
            <fieldset disabled={!!selected.locked} className="layer-fields">
            {selected.kind === 'text' && <label className="field-label">Text
              <input key={selected.id} autoFocus placeholder="Enter text" value={selected.text ?? ''} onChange={e => updateLayer(selected.id, { text: e.target.value, name: e.target.value || 'Text layer' })}/></label>}
            {selected.kind === 'text' && <TextControls key={selected.id} layer={selected}
              update={changes => updateLayer(selected.id, changes)} />}
            {(selected.kind === 'text' || selected.kind === 'outline') &&
              <TextStrokeControls layer={selected} update={changes => updateLayer(selected.id, changes)} />}
            <div className="field-grid">
              {(selected.kind === 'text' ? ['x', 'y'] as const : ['x', 'y', 'width', 'height'] as const).map(key => <label key={key} className="field-label">
                {{ x: 'X position', y: 'Y position', width: 'Width', height: 'Height' }[key]}
                <span className="number-field"><input type="number" min="0" step="0.1"
                  value={Number((selected[key] / scale).toFixed(2))}
                  onChange={e => { const value = e.target.valueAsNumber; if (Number.isFinite(value)) updateLayer(selected.id, { [key]: value * scale }); }}/>
                  <small>{unit}</small></span>
              </label>)}
            </div>
            {selected.kind !== 'image' && <><div className="field-label spaced">Artwork color</div>
            <ColorPicker key={`${selected.id}-${selected.color}-${JSON.stringify(selected.colorSpec)}`}
              color={selected.color} spec={selected.colorSpec} swatches={design.brandSwatches ?? []}
              apply={(color, colorSpec) => updateLayer(selected.id, { color, colorSpec })} />
            <label className="check-row"><input type="checkbox" checked={selected.gradient} disabled={!rule.gradients || selected.kind === 'text'}
              onChange={e => updateLayer(selected.id, { gradient: e.target.checked })}/> Gradient fill</label>
            <div className="color-caption">{designColors(design).length} {designColors(design).length === 1 ? 'color' : 'colors'} in design</div></>}
            </fieldset>
          </div>}
        </aside>
      </div>
    </main>
    {notice && <div className="toast" role="status">{notice}</div>}
    {dialog && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setDialog(null); }}>
      <section className="modal" role="dialog" aria-modal="true" aria-label={dialog === 'brand' || dialog === 'logo' ? 'Apply brand kit' : 'Save design'}>
        <div className="modal-heading"><h2>{dialog === 'brand' || dialog === 'logo' ? 'Apply brand kit' : dialog === 'clone' ? 'Save as a variant' : 'Save design'}</h2>
          <IconButton icon="close" label="Close dialog" onClick={() => setDialog(null)}/></div>
        {dialog === 'brand' || dialog === 'logo' ? <BrandKitPicker
          apply={kit => { void applyBrandKit(kit, dialog === 'logo' ? zoneId : undefined); }}/> : <form onSubmit={persist}>
          <label className="field-label">Design name<input autoFocus required maxLength={80} value={dialogName} onChange={e => setDialogName(e.target.value)}/></label>
          <label className="field-label spaced">Colorway
            <select value={dialogColor} onChange={e => setDialogColor(e.target.value)}>
              {!garmentColors.some(c => c.value === dialogColor) && <option value={dialogColor}>Custom</option>}
              {garmentColors.map(color => <option key={color.value} value={color.value}>{color.name}</option>)}
            </select>
          </label>
          <div className="modal-actions"><button type="button" className="button secondary" onClick={() => setDialog(null)}>Cancel</button>
            <button className="button primary" type="submit"><Icon name="save" size={16}/> Save to My Designs</button></div>
        </form>}
      </section>
    </div>}
  </div>;
}

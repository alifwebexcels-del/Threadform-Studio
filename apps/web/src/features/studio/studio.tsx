'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react';
import Link from 'next/link';
import { Canvas } from './canvas';
import { BrandMark, Icon, ZoneGlyph, type IconName } from './icons';
import {
  applyMethod, clampLayer, designColors, getZone, initialDesign, methodRules, resizeLayer, zones,
  type Design, type Layer, type PrintMethod, type ResizeHandle, type ZoneId,
} from './model';

type History = { past: Design[]; present: Design; future: Design[] };
type Dialog = 'save' | 'clone' | 'library' | null;
const storageKey = 'apparel-studio-designs-v1';
const inkColors = ['#f5ead5', '#e8b86a', '#243d35', '#c9573c', '#ffffff', '#171d1a'];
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

function pointOnCanvas(svg: SVGSVGElement | null, x: number, y: number) {
  if (!svg) return null;
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  return new DOMPoint(x, y).matrixTransform(matrix.inverse());
}

export function Studio() {
  const [history, setHistory] = useState<History>(() => ({ past: [], present: initialDesign(), future: [] }));
  const [zoneId, setZoneId] = useState<ZoneId>('front');
  const [selectedId, setSelectedId] = useState<string | null>('wordmark');
  const [unit, setUnit] = useState<'cm' | 'in'>('cm');
  const [grid, setGrid] = useState(true);
  const [ruler, setRuler] = useState(true);
  const [background, setBackground] = useState(true);
  const [zoom, setZoom] = useState(100);
  const [resetView, setResetView] = useState(0);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [dialogName, setDialogName] = useState('');
  const [dialogColor, setDialogColor] = useState('#426759');
  const [saved, setSaved] = useState<Design[]>([]);
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState<Design | null>(null);
  const previewRef = useRef<Design | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ design: Design; layer: Layer; zone: ZoneId; x: number; y: number; pointer: number; handle?: ResizeHandle } | null>(null);
  const design = preview ?? history.present;
  const zone = getZone(zoneId);
  const selected = design.layers[zoneId].find(layer => layer.id === selectedId) ?? design.layers[zoneId][0];
  const rule = methodRules[design.method];
  const isSaved = saved.some(item => JSON.stringify(item) === JSON.stringify(history.present));
  const scale = unit === 'cm' ? 10 : 25.4;

  useEffect(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
      if (Array.isArray(parsed)) setSaved(parsed.filter(item =>
        item && typeof item.id === 'string' && typeof item.name === 'string' &&
        item.method in methodRules && typeof item.garmentColor === 'string' &&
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
      if (dialog || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z') return;
      const target = event.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      event.preventDefault();
      if (event.shiftKey) redo(); else undo();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, undo, redo]);

  function updateLayer(id: string, changes: Partial<Layer>, base = history.present, targetZone = zoneId) {
    const layers = base.layers[targetZone].map(layer => layer.id === id ? clampLayer({ ...layer, ...changes }, targetZone) : layer);
    const next = { ...base, layers: { ...base.layers, [targetZone]: layers } };
    if (designColors(next).length > methodRules[next.method].maxColors) {
      setNotice(`${next.method} allows up to ${methodRules[next.method].maxColors} colors.`);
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
      text: kind === 'text' ? 'Your text' : undefined,
      x: zone.width * .2, y: zone.height * .3, width: Math.min(65, zone.width * .6),
      height: kind === 'text' ? Math.min(14, zone.height * .35) : Math.min(35, zone.height * .55),
      color: designColors(history.present)[0] ?? '#f5ead5', gradient: false,
    }, zoneId);
    commit({ ...history.present, layers: { ...history.present.layers, [zoneId]: [...history.present.layers[zoneId], layer] } });
    setSelectedId(id);
  }

  function removeLayer() {
    if (!selected) return;
    const remaining = history.present.layers[zoneId].filter(layer => layer.id !== selected.id);
    commit({ ...history.present, layers: { ...history.present.layers, [zoneId]: remaining } });
    setSelectedId(remaining[0]?.id ?? null);
  }

  function layerDown(event: PointerEvent<SVGGElement>, targetZone: ZoneId, layer: Layer) {
    if (event.button !== 0) return;
    event.stopPropagation();
    const point = pointOnCanvas(svgRef.current, event.clientX, event.clientY);
    if (!point) return;
    setZoneId(targetZone);
    setSelectedId(layer.id);
    drag.current = { design: history.present, layer, zone: targetZone, x: point.x, y: point.y, pointer: event.pointerId };
    svgRef.current?.setPointerCapture(event.pointerId);
  }

  function resizeDown(event: PointerEvent<SVGRectElement>, targetZone: ZoneId, layer: Layer, handle: ResizeHandle) {
    if (event.button !== 0) return;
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
    const moved = current.handle
      ? resizeLayer(current.layer, current.zone, current.handle, dx, dy, event.shiftKey, event.altKey)
      : clampLayer({ ...current.layer, x: current.layer.x + dx, y: current.layer.y + dy }, current.zone);
    const next = { ...current.design, layers: { ...current.design.layers,
      [current.zone]: current.design.layers[current.zone].map(layer => layer.id === moved.id ? moved : layer) } };
    previewRef.current = next;
    setPreview(next);
  }

  function layerUp(event: PointerEvent<SVGSVGElement>) {
    if (!drag.current || event.pointerId !== drag.current.pointer) return;
    if (event.type !== 'pointercancel' && previewRef.current) commit(previewRef.current);
    drag.current = null;
    previewRef.current = null;
    setPreview(null);
    if (svgRef.current?.hasPointerCapture(event.pointerId)) svgRef.current.releasePointerCapture(event.pointerId);
  }

  function openSave(kind: 'save' | 'clone') {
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

  function loadDesign(item: Design) {
    setHistory({ past: [], present: item, future: [] });
    setZoneId('front');
    setSelectedId(item.layers.front[0]?.id ?? null);
    setDialog(null);
    setNotice(`Opened ${item.name}.`);
  }

  function changeMethod(method: PrintMethod) {
    const next = applyMethod(history.present, method);
    if (JSON.stringify(next.layers) !== JSON.stringify(history.present.layers))
      setNotice('Artwork adjusted to fit the selected print method.');
    commit(next);
  }

  return <div className="studio-shell">
    <header className="topbar">
      <div className="brand"><BrandMark /><span>Threadform <b>Studio</b></span></div>
      <div className="top-divider" />
      <nav className="top-nav" aria-label="Workspace navigation">
        <button className="nav-current" onClick={() => setDialog(null)}>Design studio</button>
        <button onClick={() => setDialog('library')}><Icon name="folder" size={16}/> My designs</button>
        <Link href="/orders">Orders</Link>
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
              <div><strong>Classic T-shirt</strong><small>Sample template</small></div></div>
            <div className="field-label spaced">Garment color</div>
            <div className="swatches">
              {garmentColors.map(color => <button key={color.value} type="button" title={color.name}
                aria-label={`${color.name} garment color`} aria-pressed={design.garmentColor === color.value}
                className={`swatch ${design.garmentColor === color.value ? 'chosen' : ''}`}
                style={{ backgroundColor: color.value }}
                onClick={() => commit({ ...history.present, garmentColor: color.value })} />)}
            </div>
            <div className="color-caption">{garmentColors.find(c => c.value === design.garmentColor)?.name ?? 'Custom color'}</div>
          </div>
          <div className="panel-section">
            <div className="section-label">Placement zones <span className="count-badge">{zones.length}</span></div>
            <div className="zone-list">
              {zones.map(item => <button key={item.id} className={`zone-button ${zoneId === item.id ? 'selected' : ''}`}
                onClick={() => chooseZone(item.id)} aria-pressed={zoneId === item.id}>
                <span className="zone-glyph"><ZoneGlyph zone={item.id}/></span><span>{item.name}</span>
                {design.layers[item.id].length > 0 && <small>{design.layers[item.id].length}</small>}
              </button>)}
            </div>
          </div>
          <div className="panel-section last-section">
            <div className="section-label">Print method</div>
            <select value={design.method} onChange={event => changeMethod(event.target.value as PrintMethod)}>
              {Object.keys(methodRules).map(method => <option key={method}>{method}</option>)}
            </select>
            <div className="method-note"><Icon name="palette" size={16}/><span>{rule.description}. {rule.gradients ? 'Gradients enabled.' : 'Gradients disabled.'}</span></div>
          </div>
        </aside>
        <section className="panel canvas-panel" aria-label="Design canvas">
          <div className="canvas-heading"><div className="canvas-title"><h2>Design canvas</h2><span>{design.name}</span></div>
            <div className="view-switch" aria-label="Garment view">
              {(['Front', 'Back'] as const).map(view => <button key={view} className={zone.view === view ? 'selected' : ''}
                aria-pressed={zone.view === view} onClick={() => chooseZone(view === 'Front' ? 'front' : 'back')}>{view}</button>)}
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
            </div>
            <div className="unit-switch" aria-label="Measurement units">
              {(['cm', 'in'] as const).map(value => <button key={value} className={unit === value ? 'selected' : ''}
                aria-pressed={unit === value} onClick={() => setUnit(value)}>{value}</button>)}
            </div>
          </div>
          <Canvas design={design} zoneId={zoneId} selectedId={selected?.id ?? null} unit={unit} grid={grid} ruler={ruler}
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
          </div>
          <div className="panel-section">
            <div className="section-label">Layers <span className="count-badge">{design.layers[zoneId].length}</span></div>
            <div className="layer-list">
              {design.layers[zoneId].length === 0 && <div className="empty-note">Add artwork to this zone.</div>}
              {[...design.layers[zoneId]].reverse().map(layer => <button key={layer.id}
                className={`layer-row ${selected?.id === layer.id ? 'selected' : ''}`}
                onClick={() => setSelectedId(layer.id)} aria-pressed={selected?.id === layer.id}>
                <span className="layer-thumb" style={{ color: layer.color }}><Icon name={layer.kind === 'text' ? 'text' : 'shape'} size={15}/></span>
                <span>{layer.name}</span><i style={{ backgroundColor: layer.color }}/>
              </button>)}
            </div>
          </div>
          {selected && <div className="panel-section last-section">
            <div className="section-label">Layer properties <IconButton icon="trash" label="Delete selected layer" onClick={removeLayer}/></div>
            {selected.kind === 'text' && <label className="field-label">Text
              <input value={selected.text ?? ''} onChange={e => updateLayer(selected.id, { text: e.target.value, name: e.target.value || 'Text layer' })}/></label>}
            <div className="field-grid">
              {(['x', 'y', 'width', 'height'] as const).map(key => <label key={key} className="field-label">
                {{ x: 'X position', y: 'Y position', width: 'Width', height: 'Height' }[key]}
                <span className="number-field"><input type="number" min="0" step="0.1"
                  value={Number((selected[key] / scale).toFixed(2))}
                  onChange={e => { const value = e.target.valueAsNumber; if (Number.isFinite(value)) updateLayer(selected.id, { [key]: value * scale }); }}/>
                  <small>{unit}</small></span>
              </label>)}
            </div>
            <div className="field-label spaced">Artwork color</div>
            <div className="swatches ink-swatches">
              {inkColors.map(color => <button key={color} className={`swatch ${selected.color === color ? 'chosen' : ''}`}
                style={{ backgroundColor: color }} aria-label={`Set artwork color ${color}`} title={color}
                onClick={() => updateLayer(selected.id, { color })}/>)}
              <label className="custom-color" title="Custom artwork color"><Icon name="plus" size={14}/>
                <input type="color" value={selected.color} aria-label="Custom artwork color" onChange={e => updateLayer(selected.id, { color: e.target.value })}/></label>
            </div>
            <label className="check-row"><input type="checkbox" checked={selected.gradient} disabled={!rule.gradients || selected.kind === 'text'}
              onChange={e => updateLayer(selected.id, { gradient: e.target.checked })}/> Gradient fill</label>
            <div className="color-caption">{designColors(design).length} {designColors(design).length === 1 ? 'color' : 'colors'} in design</div>
          </div>}
        </aside>
      </div>
    </main>
    {notice && <div className="toast" role="status">{notice}</div>}
    {dialog && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setDialog(null); }}>
      <section className="modal" role="dialog" aria-modal="true" aria-label={dialog === 'library' ? 'My designs' : 'Save design'}>
        <div className="modal-heading"><h2>{dialog === 'library' ? 'My designs' : dialog === 'clone' ? 'Save as a variant' : 'Save design'}</h2>
          <IconButton icon="close" label="Close dialog" onClick={() => setDialog(null)}/></div>
        {dialog === 'library' ? <div className="library-list">
          {!saved.length && <p>No saved designs yet. Use Save design to add one.</p>}
          {saved.map(item => <button key={item.id} className="library-item" onClick={() => loadDesign(item)}>
            <span className="library-color" style={{ backgroundColor: item.garmentColor }}/><span><strong>{item.name}</strong><small>{item.method}</small></span>
            <Icon name="chevron" size={16}/></button>)}
        </div> : <form onSubmit={persist}>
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

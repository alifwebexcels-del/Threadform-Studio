'use client';

import { useState } from 'react';
import type { Layer } from './model';
import {
  availableLocalFonts, buildTextShape, fontChoices, localFontAccess, registerLocalFonts, textStyle, type TextStyle,
} from './typography';

export function TextControls({ layer, update }: {
  layer: Layer;
  update: (changes: Partial<Layer>) => void;
}) {
  const style = textStyle(layer);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [local, setLocal] = useState(availableLocalFonts);
  function change(values: Partial<TextStyle>) {
    update({ textStyle: { ...style, ...values } });
    setError('');
  }
  async function outline() {
    setBusy(true);
    setError('');
    try {
      const shape = await buildTextShape(layer);
      if (!shape.paths.length) throw new Error('Enter text before converting it.');
      update({ kind: 'outline', outlinePaths: shape.paths, outlineViewWidth: 100 * shape.width / shape.height,
        width: shape.width, height: shape.height, aspectRatio: shape.width / shape.height });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to outline text.');
    } finally {
      setBusy(false);
    }
  }
  async function enableFonts() {
    setError('');
    const query = localFontAccess();
    if (!query) {
      setError('System font access is unavailable in this browser. Use a supported browser on a secure connection.');
      return;
    }
    try {
      registerLocalFonts(await query.call(window));
      setLocal(availableLocalFonts());
      setError('');
    } catch {
      setError('Font access was not granted. Bundled fonts remain available.');
    }
  }
  return <div className="text-controls">
    <label className="field-label">Font
      <select value={style.font} onChange={event => change({ font: event.target.value as TextStyle['font'] })}>
        {fontChoices.map(font => <option key={font.id} value={font.id}>{font.name}</option>)}
        {local.map(font => <option key={font.id} value={font.id}>{font.name}</option>)}
        {style.font.startsWith('local:') && !local.some(font => font.id === style.font) &&
          <option value={style.font}>System font unavailable</option>}
      </select>
    </label>
    <button type="button" className="button secondary" onClick={() => void enableFonts()}>Enable system fonts</button>
    <p className="color-caption">Your browser will ask permission before reading installed fonts.</p>
    <label className="field-label">Weight
      <select value={style.weight} onChange={event => change({ weight: Number(event.target.value) })}>
        {[400, 600, 700, 800].map(weight => <option key={weight} value={weight}> {weight}</option>)}
      </select>
    </label>
    <label className="field-label">Font size (mm)
      <input type="number" min="1" max="500" step=".1" value={Number(style.fontSize.toFixed(2))}
        onChange={event => { const value = event.target.valueAsNumber; if (value >= 1 && value <= 500) change({ fontSize: value }); }}/>
    </label>
    <label className="field-label">Letter spacing · {style.tracking.toFixed(2)} em
      <input type="range" min="-.15" max=".5" step=".01" value={style.tracking}
        onChange={event => change({ tracking: Number(event.target.value) })}/>
    </label>
    <label className="field-label">Curve · {style.curve}°
      <input type="range" min="-120" max="120" step="5" value={style.curve}
        onChange={event => change({ curve: Number(event.target.value) })}/>
    </label>
    <button type="button" className="button secondary" disabled={busy} onClick={() => void outline()}>
      {busy ? 'Converting…' : 'Convert text to outline'}
    </button>
    <p className="color-caption">Outlines become vector paths. Undo to return to editable text.</p>
    {error && <p className="text-control-error" role="alert">{error}</p>}
  </div>;
}

export function TextStrokeControls({ layer, update }: {
  layer: Layer; update: (changes: Partial<Layer>) => void;
}) {
  return <div className="text-controls">
    <label className="check-row"><input type="checkbox" checked={!!layer.strokeWidth}
      onChange={event => update({ strokeWidth: event.target.checked ? .5 : 0 })}/> Text outline</label>
    {!!layer.strokeWidth && <>
      <label className="field-label">Outline width (mm)
        <input type="number" min=".1" max="10" step=".1" value={layer.strokeWidth}
          onChange={event => { const value = event.target.valueAsNumber; if (value >= .1 && value <= 10) update({ strokeWidth: value }); }}/>
      </label>
      <label className="field-label">Outline color
        <input type="color" value={layer.strokeColor ?? '#171d1a'} onChange={event => update({ strokeColor: event.target.value })}/>
      </label>
    </>}
  </div>;
}

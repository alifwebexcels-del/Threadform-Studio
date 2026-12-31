'use client';

import { useState, type FormEvent } from 'react';
import { cmykToRgb, hexToRgb, rgbToCmyk, rgbToHex, type ColorSpec } from './color-model';

// Screen approximations. Confirm production colors against a physical Solid Coated guide.
const coated = [
  { name: 'Black', pantone: 'Black C', hex: '#2d2926' },
  { name: 'Red', pantone: '186 C', hex: '#c8102e' },
  { name: 'Blue', pantone: '286 C', hex: '#0033a0' },
  { name: 'Yellow', pantone: '116 C', hex: '#ffcd00' },
  { name: 'Green', pantone: '354 C', hex: '#00b140' },
  { name: 'Orange', pantone: 'Orange 021 C', hex: '#fe5000' },
];
const basic = ['#f5ead5', '#e8b86a', '#243d35', '#c9573c', '#ffffff', '#171d1a'];
type Swatch = { name: string; pantone: string; hex: string };
type Mode = ColorSpec['mode'];

export function ColorPicker({ color, spec, swatches, apply }: {
  color: string; spec?: ColorSpec; swatches: Swatch[]; apply: (color: string, spec: ColorSpec) => void;
}) {
  const initialRgb = hexToRgb(color) ?? { r: 255, g: 255, b: 255 };
  const [mode, setMode] = useState<Mode>(spec?.mode ?? 'RGB');
  const [hex, setHex] = useState(color);
  const [rgb, setRgb] = useState({ r: String(initialRgb.r), g: String(initialRgb.g), b: String(initialRgb.b) });
  const [cmyk, setCmyk] = useState(() => {
    const values = spec?.mode === 'CMYK' ? spec.values : rgbToCmyk(initialRgb);
    return { c: String(values.c), m: String(values.m), y: String(values.y), k: String(values.k) };
  });
  const [code, setCode] = useState(spec?.mode === 'PANTONE_SOLID_COATED' ? spec.code : '');
  const [pantoneHex, setPantoneHex] = useState(color);
  const [error, setError] = useState('');
  const palette = [...swatches, ...coated];
  const numbers = (values: Record<string, string>, max: number) =>
    Object.values(values).every(value => value.trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= max);
  const rgbHex = hexToRgb(hex) && numbers(rgb, 255)
    ? rgbToHex({ r: Number(rgb.r), g: Number(rgb.g), b: Number(rgb.b) }) : null;
  const cmykValues = { c: Number(cmyk.c), m: Number(cmyk.m), y: Number(cmyk.y), k: Number(cmyk.k) };
  const preview = mode === 'RGB' ? rgbHex : mode === 'CMYK'
    ? numbers(cmyk, 100) ? rgbToHex(cmykToRgb(cmykValues)) : null : pantoneHex;

  function chooseMode(next: Mode) {
    setError('');
    if (preview) {
      const value = hexToRgb(preview)!;
      setHex(preview);
      setRgb({ r: String(value.r), g: String(value.g), b: String(value.b) });
      const values = rgbToCmyk(value);
      setCmyk({ c: String(values.c), m: String(values.m), y: String(values.y), k: String(values.k) });
      setPantoneHex(preview);
    }
    setMode(next);
  }
  function choosePantone(swatch: Swatch) {
    setCode(swatch.pantone);
    setPantoneHex(swatch.hex);
    setError('');
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!preview || (mode === 'PANTONE_SOLID_COATED' && !code.trim())) {
      setError('Enter valid color values and a Pantone code when applicable.');
      return;
    }
    apply(preview.toLowerCase(), mode === 'CMYK' ? { mode, values: cmykValues } :
      mode === 'PANTONE_SOLID_COATED' ? { mode, code: code.trim() } : { mode });
    setError('');
  }
  return (
    <div className="color-picker">
      <div className="color-mode-tabs" aria-label="Color mode">
        {(['RGB', 'CMYK', 'PANTONE_SOLID_COATED'] as const).map(value => (
          <button key={value} type="button" aria-pressed={mode === value} onClick={() => chooseMode(value)}>
            {value === 'PANTONE_SOLID_COATED' ? 'Pantone' : value}
          </button>
        ))}
      </div>
      <form onSubmit={submit}>
        <div className="color-preview"><i style={{ background: preview ?? color }} /><span>RGB preview <strong>{preview ?? '—'}</strong></span></div>
        {mode === 'RGB' && <>
          <label className="field-label">Hex
            <input value={hex} maxLength={7} onChange={event => {
              const value = event.target.value;
              setHex(value);
              const parsed = hexToRgb(value);
              if (parsed) setRgb({ r: String(parsed.r), g: String(parsed.g), b: String(parsed.b) });
            }} />
          </label>
          <div className="color-channel-grid">{(['r', 'g', 'b'] as const).map(channel => (
            <label key={channel} className="field-label">{channel.toUpperCase()}
              <input type="number" min="0" max="255" step="1" value={rgb[channel]} onChange={event => {
                const next = { ...rgb, [channel]: event.target.value };
                setRgb(next);
                if (numbers(next, 255)) setHex(rgbToHex({ r: +next.r, g: +next.g, b: +next.b }));
              }} />
            </label>
          ))}</div>
        </>}
        {mode === 'CMYK' && <>
          <div className="color-channel-grid cmyk">{(['c', 'm', 'y', 'k'] as const).map(channel => (
            <label key={channel} className="field-label">{channel.toUpperCase()} %
              <input type="number" min="0" max="100" step="any" value={cmyk[channel]}
                onChange={event => setCmyk({ ...cmyk, [channel]: event.target.value })} />
            </label>
          ))}</div>
          <p className="color-caption">RGB preview is approximate. Final output depends on the print profile.</p>
        </>}
        {mode === 'PANTONE_SOLID_COATED' && <>
          <label className="field-label">Solid Coated swatch
            <select value="" onChange={event => { const swatch = palette[Number(event.target.value)]; if (swatch) choosePantone(swatch); }}>
              <option value="" disabled>Choose a swatch</option>
              {palette.map((swatch, index) => <option key={index} value={index}>{swatch.pantone} · {swatch.name}</option>)}
            </select>
          </label>
          <label className="field-label spaced">Pantone code
            <input value={code} maxLength={40} placeholder="e.g. 186 C" onChange={event => setCode(event.target.value)} />
          </label>
          <label className="field-label spaced">Preview color
            <input type="color" value={pantoneHex} onChange={event => setPantoneHex(event.target.value)} />
          </label>
          <p className="color-caption">Reference swatches are approximate. Verify against a physical Solid Coated guide.</p>
        </>}
        {error && <p className="admin-error" role="alert">{error}</p>}
        <button type="submit" className="button secondary color-apply">Apply color</button>
      </form>
      <div className="swatches ink-swatches">
        {basic.map(value => <button key={value} type="button" className={`swatch ${color === value ? 'chosen' : ''}`}
          style={{ backgroundColor: value }} aria-label={`Set RGB ${value}`} title={value} onClick={() => apply(value, { mode: 'RGB' })} />)}
      </div>
    </div>
  );
}

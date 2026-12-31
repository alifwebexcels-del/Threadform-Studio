'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { adminRequest } from './admin-api';
import { AdminIcon } from './admin-icons';

type Zone = {
  code: string;
  name: string;
  view: 'Front' | 'Back';
  width: number;
  height: number;
  bleed: number;
  maxLogoWidth: number;
  maxLogoHeight: number;
  x: number;
  y: number;
};
type Method = { code: string; name: string; maxColors: number | null; gradients: boolean };
type Settings = { zones: Zone[]; methods: Method[] };
type Template = { id: string; name: string; sku: string; archived: boolean };

function Input({
  label,
  value,
  onChange,
  numeric = false,
  min = 0,
}: {
  label: string;
  value: string | number;
  onChange: (v: string) => void;
  numeric?: boolean;
  min?: number;
}) {
  return (
    <label className="catalog-field">
      <span>{label}</span>
      <input
        required
        type={numeric ? 'number' : 'text'}
        min={numeric ? min : undefined}
        step={numeric ? 'any' : undefined}
        value={typeof value === 'number' && !Number.isFinite(value) ? '' : value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
const numeric = (v: string) => (v === '' ? NaN : Number(v));
function ZonePreview({ zone }: { zone: Zone }) {
  const width = Math.max(1, zone.width || 1),
    height = Math.max(1, zone.height || 1);
  const bleed = Math.max(0, zone.bleed || 0);
  const logoWidth = Math.max(0, Math.min(zone.maxLogoWidth || 0, width - 2 * bleed));
  const logoHeight = Math.max(0, Math.min(zone.maxLogoHeight || 0, height - 2 * bleed));
  const pad = Math.max(width, height) * 0.08;
  return (
    <div className="zone-preview">
      <svg
        role="img"
        aria-label="Zone boundary, bleed inset and maximum logo area"
        viewBox={`${-pad} ${-pad} ${width + pad * 2} ${height + pad * 2}`}
      >
        <rect
          width={width}
          height={height}
          rx={pad / 4}
          fill="#e7f1e8"
          stroke="#47765a"
          strokeWidth={pad / 7}
        />
        <rect
          x={bleed}
          y={bleed}
          width={Math.max(0, width - 2 * bleed)}
          height={Math.max(0, height - 2 * bleed)}
          fill="none"
          stroke="#a36d20"
          strokeWidth={pad / 7}
          strokeDasharray={`${pad / 2} ${pad / 3}`}
        />
        <rect
          x={(width - logoWidth) / 2}
          y={(height - logoHeight) / 2}
          width={logoWidth}
          height={logoHeight}
          fill="#9ccbb0"
          stroke="#176a58"
          strokeWidth={pad / 9}
        />
      </svg>
      <div>
        <strong>Zone preview</strong>
        <p>Dashed line marks the bleed inset. The filled area shows the maximum logo size.</p>
      </div>
    </div>
  );
}

export function ProductionSettings({
  templates,
  mode,
  onDirty,
}: {
  templates: Template[];
  mode: 'zones' | 'methods';
  onDirty: (dirty: boolean) => void;
}) {
  const [selectedId, setId] = useState('');
  const id = selectedId || templates[0]?.id || '';
  const [settings, setSettings] = useState<Settings | null>(null);
  const [selected, setSelected] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    onDirty(dirty);
  }, [dirty, onDirty]);
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  useEffect(() => {
    if (!id) return;
    const abort = new AbortController();
    adminRequest<Settings>(
      `/api/catalog/templates/${id}/production`,
      'GET',
      undefined,
      abort.signal,
    )
      .then(setSettings)
      .catch((e) => {
        if (!abort.signal.aborted)
          setError(e instanceof Error ? e.message : 'Unable to load settings.');
      });
    return () => abort.abort();
  }, [id]);
  function update(next: Settings) {
    setSettings(next);
    setDirty(true);
    setMessage('');
    setError('');
  }
  function zoneChange(key: keyof Zone, value: string | number) {
    if (settings)
      update({
        ...settings,
        zones: settings.zones.map((z, i) => (i === selected ? { ...z, [key]: value } : z)),
      });
  }
  function methodChange(index: number, changes: Partial<Method>) {
    if (settings)
      update({
        ...settings,
        methods: settings.methods.map((m, i) => (i === index ? { ...m, ...changes } : m)),
      });
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!settings) return;
    if (
      settings.zones.some(
        (z) =>
          ![z.width, z.height, z.bleed, z.maxLogoWidth, z.maxLogoHeight, z.x, z.y].every(
            Number.isFinite,
          ),
      ) ||
      settings.methods.some((m) => m.maxColors !== null && !Number.isFinite(m.maxColors))
    ) {
      setError('Complete all numeric fields before saving.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await adminRequest<Settings>(
        `/api/catalog/templates/${id}/production`,
        'PUT',
        settings,
      );
      setSettings(result);
      setSelected(0);
      setDirty(false);
      setMessage('Production settings saved.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save settings.');
    } finally {
      setBusy(false);
    }
  }
  const zone = settings?.zones[selected];
  return (
    <div className="tab-body production-settings">
      <h2>{mode === 'zones' ? 'Placement zones' : 'Print-method rules'}</h2>
      <p>
        {mode === 'zones'
          ? 'Set zone boundaries, bleed insets and maximum logo dimensions for each garment.'
          : 'Set the available methods, color limits and gradient support for each garment.'}
      </p>
      <label className="catalog-field">
        Apparel template
        <select
          className="catalog-select"
          value={id}
          disabled={busy || !templates.length}
          onChange={(e) => {
            if (!dirty || window.confirm('Discard unsaved production settings?')) {
              setSettings(null);
              setError('');
              setMessage('');
              setDirty(false);
              setSelected(0);
              setId(e.target.value);
            }
          }}
        >
          <option value="" disabled>
            Select a template
          </option>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} · {t.sku}
              {t.archived ? ' (archived)' : ''}
            </option>
          ))}
        </select>
      </label>
      {error && (
        <p className="catalog-feedback" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="catalog-feedback" role="status">
          {message}
        </p>
      )}
      {!templates.length && <p>Create an apparel template first.</p>}
      {settings && (
        <form onSubmit={save} className="catalog-editor-form">
          {mode === 'zones' ? (
            <>
              <div className="inline-actions">
                <select
                  className="catalog-select"
                  aria-label="Select placement zone"
                  value={zone ? selected : ''}
                  onChange={(e) => setSelected(Number(e.target.value))}
                >
                  {!zone && <option value="">No zones</option>}
                  {settings.zones.map((z, i) => (
                    <option value={i} key={i}>
                      {z.name || `Zone ${i + 1}`}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="admin-btn"
                  onClick={() => {
                    update({
                      ...settings,
                      zones: [
                        ...settings.zones,
                        {
                          code: '',
                          name: '',
                          view: 'Front',
                          width: 140,
                          height: 110,
                          bleed: 3,
                          maxLogoWidth: 134,
                          maxLogoHeight: 104,
                          x: 0,
                          y: 0,
                        },
                      ],
                    });
                    setSelected(settings.zones.length);
                  }}
                >
                  <AdminIcon name="plus" size={16} /> Add zone
                </button>
                {zone && (
                  <button
                    type="button"
                    className="admin-btn"
                    onClick={() => {
                      update({
                        ...settings,
                        zones: settings.zones.filter((_, i) => i !== selected),
                      });
                      setSelected(0);
                    }}
                  >
                    Remove zone
                  </button>
                )}
              </div>
              {zone && (
                <>
                  <div className="catalog-fields">
                    <Input
                      label="Zone name"
                      value={zone.name}
                      onChange={(v) => zoneChange('name', v)}
                    />
                    <Input
                      label="Zone code"
                      value={zone.code}
                      onChange={(v) => zoneChange('code', v.toUpperCase())}
                    />
                    <label className="catalog-field">
                      Garment view
                      <select
                        className="catalog-select"
                        value={zone.view}
                        onChange={(e) => zoneChange('view', e.target.value)}
                      >
                        <option>Front</option>
                        <option>Back</option>
                      </select>
                    </label>
                    {(
                      [
                        ['width', 'Zone width (mm)', 0.001],
                        ['height', 'Zone height (mm)', 0.001],
                        ['bleed', 'Bleed inset (mm)', 0],
                        ['maxLogoWidth', 'Max logo width (mm)', 0.001],
                        ['maxLogoHeight', 'Max logo height (mm)', 0.001],
                        ['x', 'Origin X (mm)', 0],
                        ['y', 'Origin Y (mm)', 0],
                      ] as const
                    ).map(([key, label, min]) => (
                      <Input
                        key={key}
                        label={label}
                        value={zone[key]}
                        numeric
                        min={min}
                        onChange={(v) => zoneChange(key, numeric(v))}
                      />
                    ))}
                  </div>
                  <ZonePreview zone={zone} />
                </>
              )}
            </>
          ) : (
            <div className="catalog-rows">
              {settings.methods.map((m, i) => (
                <div className="method-rule" key={i}>
                  <div className="catalog-fields">
                    <Input
                      label="Method name"
                      value={m.name}
                      onChange={(v) => methodChange(i, { name: v })}
                    />
                    <Input
                      label="Method code"
                      value={m.code}
                      onChange={(v) => methodChange(i, { code: v.toUpperCase() })}
                    />
                    {m.maxColors !== null ? (
                      <Input
                        label="Maximum colors"
                        numeric
                        min={1}
                        value={m.maxColors}
                        onChange={(v) => methodChange(i, { maxColors: numeric(v) })}
                      />
                    ) : (
                      <p className="method-full-color">Unlimited colors</p>
                    )}
                  </div>
                  <div className="inline-actions">
                    <label className="admin-check">
                      <input
                        type="checkbox"
                        checked={m.maxColors === null}
                        onChange={(e) =>
                          methodChange(i, { maxColors: e.target.checked ? null : 3 })
                        }
                      />{' '}
                      Full color
                    </label>
                    <label className="admin-check">
                      <input
                        type="checkbox"
                        checked={m.gradients}
                        onChange={(e) => methodChange(i, { gradients: e.target.checked })}
                      />{' '}
                      Allow gradients
                    </label>
                    <button
                      type="button"
                      className="admin-btn small"
                      disabled={settings.methods.length === 1}
                      onClick={() =>
                        update({ ...settings, methods: settings.methods.filter((_, n) => n !== i) })
                      }
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
              <button
                type="button"
                className="admin-btn"
                onClick={() =>
                  update({
                    ...settings,
                    methods: [
                      ...settings.methods,
                      { code: '', name: '', maxColors: 3, gradients: false },
                    ],
                  })
                }
              >
                <AdminIcon name="plus" size={16} /> Add method
              </button>
            </div>
          )}
          <div className="catalog-footer">
            <button className="admin-btn primary" disabled={!dirty || busy}>
              {busy ? 'Saving…' : 'Save production settings'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { adminRequest as request } from './admin-api';
import { AdminIcon } from './admin-icons';
import { usd } from './admin-data';
import { CatalogImport, downloadExample } from './catalog-import';
import { ProductionSettings } from './production-settings';

type Size = { code: string; chestWidth: number; length: number; price: number };
type Addon = { code: string; name: string; price: number; active: boolean };
type Draft = {
  sku: string;
  name: string;
  silhouette: string;
  gsm: number;
  moq: number;
  price: number;
  fabric?: string | null;
  leadTimeDays?: number | null;
  sizes: Size[];
  addons: Addon[];
};
type Template = Draft & { id: string; archived: boolean };
const endpoint = '/api/catalog/templates';

function fresh(): Draft {
  return {
    sku: '',
    name: '',
    silhouette: 'T_SHIRT',
    gsm: 180,
    moq: 10,
    price: 0,
    fabric: null,
    leadTimeDays: null,
    sizes: ['S', 'M', 'L', 'XL'].map((code) => ({ code, chestWidth: 0, length: 0, price: 0 })),
    addons: [],
  };
}
function Field({
  label,
  value,
  onChange,
  numeric = false,
  min = 0,
  step = 'any',
}: {
  label: string;
  value: string | number | null;
  onChange: (value: string) => void;
  numeric?: boolean;
  min?: number;
  step?: string;
}) {
  return (
    <label className="catalog-field">
      <span>{label}</span>
      <input
        value={typeof value === 'number' && !Number.isFinite(value) ? '' : (value ?? '')}
        required
        type={numeric ? 'number' : 'text'}
        min={numeric ? min : undefined}
        step={numeric ? step : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
const numericValue = (value: string) => (value === '' ? NaN : Number(value));

function TemplateEditor({
  template,
  close,
  saved,
  initialTab,
}: {
  template: Template | null;
  close: () => void;
  saved: (template: Template) => void;
  initialTab: 'Details' | 'Size chart';
}) {
  const [draft, setDraft] = useState<Draft>(() =>
    template
      ? {
          sku: template.sku,
          name: template.name,
          silhouette: template.silhouette,
          gsm: template.gsm,
          moq: template.moq,
          price: template.price,
          fabric: template.fabric ?? null,
          leadTimeDays: template.leadTimeDays ?? null,
          sizes: template.sizes.map((s) => ({ ...s })),
          addons: template.addons.map((a) => ({ ...a })),
        }
      : fresh(),
  );
  const [tab, setTab] = useState<'Details' | 'Size chart' | 'Add-ons'>(initialTab);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  function change<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((old) => ({ ...old, [key]: value }));
  }
  function sizeChange(index: number, key: keyof Size, value: string) {
    change(
      'sizes',
      draft.sizes.map((s, i) =>
        i === index ? { ...s, [key]: key === 'code' ? value : numericValue(value) } : s,
      ),
    );
  }
  function addonChange(index: number, key: keyof Addon, value: string | boolean) {
    change(
      'addons',
      draft.addons.map((a, i) =>
        i === index ? { ...a, [key]: key === 'price' ? numericValue(String(value)) : value } : a,
      ),
    );
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.sizes.length) {
      setError('Add at least one size.');
      setTab('Size chart');
      return;
    }
    const numbers = [
      draft.gsm,
      draft.moq,
      draft.price,
      ...draft.sizes.flatMap((s) => [s.chestWidth, s.length, s.price]),
      ...draft.addons.map((a) => a.price),
    ];
    if (numbers.some((n) => !Number.isFinite(n))) {
      setError('Complete all numeric fields before saving.');
      return;
    }
    if (
      !draft.name.trim() ||
      !draft.sku.trim() ||
      !draft.silhouette.trim() ||
      !Number.isInteger(draft.gsm) ||
      !Number.isInteger(draft.moq) ||
      draft.gsm < 1 ||
      draft.moq < 1 ||
      draft.price < 0
    ) {
      setError('Complete the template details with valid values.');
      setTab('Details');
      return;
    }
    if (
      draft.leadTimeDays != null &&
      (!Number.isSafeInteger(draft.leadTimeDays) || draft.leadTimeDays < 1)
    ) {
      setError('Lead time must be a positive number of days.');
      setTab('Details');
      return;
    }
    if (
      draft.sizes.some(
        (s) => !s.code.trim() || s.chestWidth <= 0 || s.length <= 0 || s.price < 0,
      ) ||
      new Set(draft.sizes.map((s) => s.code.trim().toUpperCase())).size !== draft.sizes.length
    ) {
      setError('Enter unique size codes, positive measurements and non-negative prices.');
      setTab('Size chart');
      return;
    }
    if (
      draft.addons.some((a) => !a.code.trim() || !a.name.trim() || a.price < 0) ||
      new Set(draft.addons.map((a) => a.code.trim().toUpperCase())).size !== draft.addons.length
    ) {
      setError('Enter unique add-on codes, names and non-negative prices.');
      setTab('Add-ons');
      return;
    }
    setBusy(true);
    setError('');
    try {
      saved(
        await request<Template>(
          template ? `${endpoint}/${template.id}` : endpoint,
          template ? 'PUT' : 'POST',
          draft,
        ),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save template.');
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape' && !busy) close();
    }
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [close, busy]);
  return (
    <div
      className="admin-overlay centered"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) close();
      }}
    >
      <section
        className="catalog-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={template ? 'Edit template' : 'New template'}
      >
        <div className="drawer-header">
          <div>
            <div className="admin-kicker">Apparel catalog</div>
            <h2>{template ? 'Edit template' : 'New template'}</h2>
          </div>
          <button className="admin-icon-button" aria-label="Close" disabled={busy} onClick={close}>
            <AdminIcon name="close" />
          </button>
        </div>
        <div className="admin-tabs">
          {(['Details', 'Size chart', 'Add-ons'] as const).map((t) => (
            <button
              key={t}
              type="button"
              className={tab === t ? 'active' : ''}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
        <form onSubmit={save} className="catalog-editor-form">
          {tab === 'Details' && (
            <div className="catalog-fields">
              <Field label="Template name" value={draft.name} onChange={(v) => change('name', v)} />
              <Field
                label="SKU"
                value={draft.sku}
                onChange={(v) => change('sku', v.toUpperCase())}
              />
              <Field
                label="Silhouette code"
                value={draft.silhouette}
                onChange={(v) => change('silhouette', v.toUpperCase())}
              />
              <Field
                label="Fabric GSM"
                numeric
                min={1}
                step="1"
                value={draft.gsm}
                onChange={(v) => change('gsm', numericValue(v))}
              />
              <label className="catalog-field">
                Fabric type
                <input
                  value={draft.fabric ?? ''}
                  maxLength={120}
                  placeholder="e.g. Cotton jersey"
                  onChange={(e) => change('fabric', e.target.value || null)}
                />
              </label>
              <label className="catalog-field">
                Estimated lead time (days)
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={draft.leadTimeDays ?? ''}
                  placeholder="Not specified"
                  onChange={(e) =>
                    change('leadTimeDays', e.target.value === '' ? null : Number(e.target.value))
                  }
                />
              </label>
              <Field
                label="Minimum order quantity"
                numeric
                min={1}
                step="1"
                value={draft.moq}
                onChange={(v) => change('moq', numericValue(v))}
              />
              <Field
                label="Minimum base price (USD)"
                numeric
                value={draft.price}
                onChange={(v) => change('price', numericValue(v))}
              />
            </div>
          )}
          {tab === 'Size chart' && (
            <div className="catalog-rows">
              <p>Measurements are in millimeters. Prices are per garment in USD.</p>
              {draft.sizes.map((s, i) => (
                <div className="catalog-size-row" key={i}>
                  <Field
                    label="Size"
                    value={s.code}
                    onChange={(v) => sizeChange(i, 'code', v.toUpperCase())}
                  />
                  <Field
                    label="Chest width (mm)"
                    numeric
                    min={0.001}
                    value={s.chestWidth}
                    onChange={(v) => sizeChange(i, 'chestWidth', v)}
                  />
                  <Field
                    label="Length (mm)"
                    numeric
                    min={0.001}
                    value={s.length}
                    onChange={(v) => sizeChange(i, 'length', v)}
                  />
                  <Field
                    label="Price (USD)"
                    numeric
                    value={s.price}
                    onChange={(v) => sizeChange(i, 'price', v)}
                  />
                  <button
                    className="admin-btn small"
                    type="button"
                    disabled={draft.sizes.length === 1}
                    onClick={() =>
                      change(
                        'sizes',
                        draft.sizes.filter((_, n) => n !== i),
                      )
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="admin-btn"
                onClick={() =>
                  change('sizes', [
                    ...draft.sizes,
                    { code: '', chestWidth: 0, length: 0, price: draft.price || 0 },
                  ])
                }
              >
                <AdminIcon name="plus" size={16} /> Add size
              </button>
            </div>
          )}
          {tab === 'Add-ons' && (
            <div className="catalog-rows">
              <p>Active add-ons are charged per garment in USD.</p>
              {draft.addons.map((a, i) => (
                <div className="catalog-addon-row" key={i}>
                  <Field
                    label="Code"
                    value={a.code}
                    onChange={(v) => addonChange(i, 'code', v.toUpperCase())}
                  />
                  <Field label="Name" value={a.name} onChange={(v) => addonChange(i, 'name', v)} />
                  <Field
                    label="Price (USD)"
                    numeric
                    value={a.price}
                    onChange={(v) => addonChange(i, 'price', v)}
                  />
                  <label className="admin-check">
                    <input
                      type="checkbox"
                      checked={a.active}
                      onChange={(e) => addonChange(i, 'active', e.target.checked)}
                    />{' '}
                    Active
                  </label>
                  <button
                    className="admin-btn small"
                    type="button"
                    onClick={() =>
                      change(
                        'addons',
                        draft.addons.filter((_, n) => n !== i),
                      )
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="admin-btn"
                onClick={() =>
                  change('addons', [
                    ...draft.addons,
                    { code: '', name: '', price: 0, active: true },
                  ])
                }
              >
                <AdminIcon name="plus" size={16} /> Add add-on
              </button>
            </div>
          )}
          {error && (
            <p className="admin-error" role="alert">
              {error}
            </p>
          )}
          <div className="catalog-footer">
            <button type="button" className="admin-btn" onClick={close} disabled={busy}>
              Cancel
            </button>
            <button className="admin-btn primary" disabled={busy}>
              {busy ? 'Saving…' : 'Save template'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export function ApparelCatalog() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [editing, setEditing] = useState<Template | 'new' | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [filter, setFilter] = useState('All');
  const [tab, setTab] = useState('Templates');
  const [productionDirty, setProductionDirty] = useState(false);
  const [query, setQuery] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [importFile, setImportFile] = useState<File | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const load = useCallback(() => {
    return request<Template[]>(endpoint)
      .then((items) => {
        setTemplates(items);
        setError('');
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : 'Unable to load catalog.');
      })
      .finally(() => setLoading(false));
  }, []);
  function reload() {
    setLoading(true);
    setError('');
    void load();
  }
  useEffect(() => {
    void load();
  }, [load]);
  const close = useCallback(() => setEditing(null), []);
  function saved(item: Template) {
    setTemplates((old) =>
      [...old.filter((t) => t.id !== item.id), item].sort((a, b) => a.name.localeCompare(b.name)),
    );
    setEditing(null);
    setMessage('Template saved.');
    setError('');
  }
  async function archive(item: Template) {
    setPending(item.id);
    setError('');
    setMessage('');
    try {
      const updated = await request<Template>(`${endpoint}/${item.id}/archive`, 'PATCH', {
        archived: !item.archived,
      });
      setTemplates((old) => old.map((t) => (t.id === item.id ? updated : t)));
      setMessage(updated.archived ? 'Template archived.' : 'Template restored.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to update template.');
    } finally {
      setPending(null);
    }
  }
  const visible = templates.filter(
    (t) =>
      (filter === 'All' || t.archived === (filter === 'Archived')) &&
      `${t.name} ${t.sku}`.toLowerCase().includes(query.toLowerCase().trim()),
  );
  return (
    <>
      <div className="admin-heading">
        <div>
          <div className="admin-kicker">Commercial</div>
          <h1>Apparel catalog</h1>
          <p>Manage garment templates, size charts, pricing and minimum quantities.</p>
        </div>
        <button
          className="admin-btn primary"
          onClick={() => {
            setMessage('');
            setEditing('new');
          }}
        >
          <AdminIcon name="plus" size={16} /> New template
        </button>
      </div>
      <section className="admin-card">
        <div className="admin-tabs">
          {['Templates', 'Size charts', 'Placement zones', 'Print methods'].map((name) => (
            <button
              key={name}
              className={tab === name ? 'active' : ''}
              onClick={() => {
                const leavingProduction = !['Placement zones', 'Print methods'].includes(name);
                if (
                  leavingProduction &&
                  productionDirty &&
                  !window.confirm('Discard unsaved production settings?')
                )
                  return;
                if (leavingProduction) setProductionDirty(false);
                setTab(name);
              }}
            >
              {name}
            </button>
          ))}
        </div>
        {tab === 'Templates' ? (
          <>
            <div className="card-heading">
              <div>
                <h2>Garment templates</h2>
                <p>Prices are in USD per garment.</p>
              </div>
              <div className="inline-actions">
                <input
                  ref={file}
                  type="file"
                  accept=".csv,text/csv"
                  hidden
                  onChange={(e) => {
                    const selected = e.target.files?.[0];
                    if (selected) {
                      setMessage('');
                      setImportFile(selected);
                    }
                    e.target.value = '';
                  }}
                />
                <button className="admin-btn" onClick={downloadExample}>
                  CSV template
                </button>
                <button
                  className="admin-btn"
                  disabled={loading}
                  onClick={() => file.current?.click()}
                >
                  Import CSV
                </button>
                <a className="admin-btn" href={`${endpoint}/export.csv`} download>
                  Export CSV
                </a>
              </div>
            </div>
            <div className="admin-filters">
              <label className="admin-search">
                <AdminIcon name="search" size={17} />
                <input
                  aria-label="Search templates"
                  placeholder="Search name or SKU"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <select
                className="catalog-select"
                aria-label="Template state"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                {['All', 'Active', 'Archived'].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <span className="filter-count">{visible.length} templates</span>
            </div>
            {error && (
              <div className="catalog-feedback" role="alert">
                {error}{' '}
                <button className="admin-btn small" onClick={reload}>
                  Retry
                </button>
              </div>
            )}
            {message && (
              <p className="catalog-feedback" role="status">
                {message}
              </p>
            )}
            {loading ? (
              <p className="admin-empty">Loading templates…</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Template</th>
                      <th>SKU</th>
                      <th>GSM</th>
                      <th>MOQ</th>
                      <th>Sizes</th>
                      <th>Base price</th>
                      <th>State</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((t) => (
                      <tr key={t.id}>
                        <td>
                          <strong>{t.name}</strong>
                        </td>
                        <td>{t.sku}</td>
                        <td>{t.gsm}</td>
                        <td>{t.moq}</td>
                        <td>{t.sizes.length}</td>
                        <td>{usd(t.price)}</td>
                        <td>
                          <span className={`admin-status ${t.archived ? 'amber' : 'green'}`}>
                            <i />
                            {t.archived ? 'Archived' : 'Active'}
                          </span>
                        </td>
                        <td>
                          <div className="inline-actions">
                            <button className="admin-btn small" onClick={() => setEditing(t)}>
                              Edit
                            </button>
                            <button
                              className="admin-btn small"
                              disabled={pending === t.id}
                              onClick={() => void archive(t)}
                            >
                              {t.archived ? 'Restore' : 'Archive'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!visible.length && <p className="admin-empty">No matching templates.</p>}
              </div>
            )}
          </>
        ) : tab === 'Size charts' ? (
          <div className="tab-body">
            <h2>Template size charts</h2>
            <p>Measurements in millimeters and prices per garment in USD.</p>
            {error && (
              <p className="catalog-feedback" role="alert">
                {error}{' '}
                <button className="admin-btn small" onClick={reload}>
                  Retry
                </button>
              </p>
            )}
            {loading ? (
              <p>Loading size charts…</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Template</th>
                      <th>Size</th>
                      <th>Chest width</th>
                      <th>Length</th>
                      <th>Price</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {templates.flatMap((t) =>
                      t.sizes.map((s) => (
                        <tr key={`${t.id}-${s.code}`}>
                          <td>{t.name}</td>
                          <td>{s.code}</td>
                          <td>{s.chestWidth} mm</td>
                          <td>{s.length} mm</td>
                          <td>{usd(s.price)}</td>
                          <td>
                            <button className="admin-btn small" onClick={() => setEditing(t)}>
                              Edit template
                            </button>
                          </td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
                {!templates.length && <p className="admin-empty">No templates available.</p>}
              </div>
            )}
          </div>
        ) : (
          <ProductionSettings
            templates={templates}
            mode={tab === 'Placement zones' ? 'zones' : 'methods'}
            onDirty={setProductionDirty}
          />
        )}
      </section>
      {editing && (
        <TemplateEditor
          template={editing === 'new' ? null : editing}
          close={close}
          saved={saved}
          initialTab={tab === 'Size charts' ? 'Size chart' : 'Details'}
        />
      )}
      {importFile && (
        <CatalogImport
          file={importFile}
          close={() => setImportFile(null)}
          completed={(text) => {
            setImportFile(null);
            setMessage(text);
            reload();
          }}
        />
      )}
    </>
  );
}

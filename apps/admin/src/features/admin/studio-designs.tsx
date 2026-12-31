'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { adminRequest } from './admin-api';
import { Heading } from './admin-ui';

type Template = { id: string; name: string; sku: string; archived: boolean };
type StudioDesign = {
  id: string;
  name: string;
  templateId: string;
  templateName: string;
  garmentColor: string;
  archived: boolean;
  artwork: { text: string; inkColor: string; emblem: boolean };
};

export function StudioDesigns() {
  const [items, setItems] = useState<StudioDesign[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [editing, setEditing] = useState<StudioDesign | 'new' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    return Promise.all([
      adminRequest<StudioDesign[]>('/api/studio-designs?all=true'),
      adminRequest<Template[]>('/api/catalog/templates'),
    ])
      .then(([designs, garments]) => {
        setItems(designs);
        setTemplates(garments.filter((t) => !t.archived));
      })
      .catch((cause: unknown) =>
        setError(cause instanceof Error ? cause.message : 'Unable to load designs.'),
      );
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      name: form.get('name'),
      templateId: form.get('templateId'),
      garmentColor: form.get('garmentColor'),
      text: form.get('text'),
      inkColor: form.get('inkColor'),
      emblem: form.get('emblem') === 'on',
    };
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await adminRequest(
        editing && editing !== 'new' ? `/api/studio-designs/${editing.id}` : '/api/studio-designs',
        editing === 'new' ? 'POST' : 'PUT',
        body,
      );
      setEditing(null);
      setNotice('Studio design saved.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save design.');
    } finally {
      setBusy(false);
    }
  }
  async function archive(item: StudioDesign) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await adminRequest(`/api/studio-designs/${item.id}/archive`, 'PATCH', {
        archived: !item.archived,
      });
      setNotice(item.archived ? 'Design restored.' : 'Design archived.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update design.');
    } finally {
      setBusy(false);
    }
  }
  const item = editing && editing !== 'new' ? editing : null;
  return (
    <>
      <Heading
        title="Studio designs"
        description="Publish starting designs for customers to customize."
        action={
          <button
            className="admin-btn primary"
            disabled={!templates.length}
            onClick={() => setEditing('new')}
          >
            New design
          </button>
        }
      />
      {error && (
        <p className="catalog-feedback" role="alert">
          {error}{' '}
          <button className="admin-btn small" onClick={() => void load()}>
            Reload
          </button>
        </p>
      )}
      {notice && (
        <p className="catalog-feedback" role="status">
          {notice}
        </p>
      )}
      {editing && (
        <section className="admin-card spaced-card">
          <form key={item?.id ?? 'new'} className="tab-body admin-form" onSubmit={save}>
            <h2>{item ? 'Edit design' : 'New design'}</h2>
            <div className="admin-form-grid">
              <label>
                Design name
                <input name="name" required maxLength={120} defaultValue={item?.name ?? ''} />
              </label>
              <label>
                Garment
                <select
                  name="templateId"
                  required
                  defaultValue={item?.templateId ?? templates[0]?.id}
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} · {t.sku}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Garment color
                <input
                  name="garmentColor"
                  type="color"
                  defaultValue={item?.garmentColor ?? '#426759'}
                />
              </label>
              <label>
                Artwork color
                <input
                  name="inkColor"
                  type="color"
                  defaultValue={item?.artwork.inkColor ?? '#e8b86a'}
                />
              </label>
              <label>
                Front text
                <input name="text" maxLength={80} defaultValue={item?.artwork.text ?? ''} />
              </label>
              <label className="admin-check">
                <input
                  name="emblem"
                  type="checkbox"
                  defaultChecked={item?.artwork.emblem ?? true}
                />{' '}
                Include emblem
              </label>
            </div>
            <div className="inline-actions">
              <button className="admin-btn primary" disabled={busy}>
                Save design
              </button>
              <button
                type="button"
                className="admin-btn"
                disabled={busy}
                onClick={() => setEditing(null)}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}
      <section className="admin-card spaced-card">
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Design</th>
                <th>Garment</th>
                <th>State</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((d) => (
                <tr key={d.id}>
                  <td>
                    <strong>{d.name}</strong>
                  </td>
                  <td>{d.templateName}</td>
                  <td>{d.archived ? 'Archived' : 'Published'}</td>
                  <td>
                    <div className="inline-actions">
                      <button
                        className="admin-btn small"
                        disabled={busy}
                        onClick={() => setEditing(d)}
                      >
                        Edit
                      </button>
                      <button
                        className="admin-btn small"
                        disabled={busy}
                        onClick={() => void archive(d)}
                      >
                        {d.archived ? 'Restore' : 'Archive'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!items.length && (
            <p className="admin-empty">
              No studio designs yet. Create one to publish it to the gallery.
            </p>
          )}
        </div>
      </section>
    </>
  );
}

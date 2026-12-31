'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { BrandMark, Icon } from '../studio/icons';

type Person = { id: string; displayName: string };
type Swatch = { name: string; pantone: string; hex: string };
type Kind = 'LOGO' | 'NECK_LABEL';
type Artwork = { kind: Kind; filename: string; mime: string; versionId: string | null };
type Kit = { id: string; name: string; swatches: Swatch[]; isDefault: boolean; archived: boolean; artwork: Artwork[] };
type Profile = Person & { email: string; contactEmail: string | null; phone: string | null;
  company: string | null; currency: string; kits: Kit[] };
type Draft = { name: string; swatches: Swatch[]; isDefault: boolean };
const base = '/api/profiles';
const kinds: Kind[] = ['LOGO', 'NECK_LABEL'];
const kindLabel = (kind: Kind) => kind === 'LOGO' ? 'Default logo' : 'Neck-label artwork';

async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(base + path, { method, cache: 'no-store',
    ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
  if (!response.ok) {
    const result = await response.json().catch(() => null) as { message?: string } | null;
    throw new Error(typeof result?.message === 'string' ? result.message : 'Request failed. Check the API connection.');
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
function fileData(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(new Error('Unable to read artwork.'));
    reader.readAsDataURL(file);
  });
}
function Field({ label, value, change, required = false, type = 'text' }: {
  label: string; value: string; change: (v: string) => void; required?: boolean; type?: string;
}) {
  return <label className="profile-field">{label}<input type={type} value={value} required={required} maxLength={254}
    onChange={e => change(e.target.value)}/></label>;
}
function KitEditor({ userId, kit, makeDefault, close, completed }: {
  userId: string; kit: Kit | null; makeDefault: boolean; close: () => void; completed: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(kit ? { name: kit.name, swatches: kit.swatches.map(s => ({ ...s })), isDefault: kit.isDefault }
    : { name: '', swatches: [], isDefault: makeDefault });
  const [id, setId] = useState(kit?.id);
  const [files, setFiles] = useState<Partial<Record<Kind, File>>>({});
  const [removed, setRemoved] = useState<Kind[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  function swatch(index: number, changes: Partial<Swatch>) {
    setDraft(old => ({ ...old, swatches: old.swatches.map((s, i) => i === index ? { ...s, ...changes } : s) }));
  }
  function selectFile(kind: Kind, file?: File) {
    if (!file) return;
    if (!['image/png','image/svg+xml'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      setError('Choose a PNG or SVG file up to 10 MB.'); return;
    }
    setError(''); setFiles(old => ({ ...old, [kind]: file })); setRemoved(old => old.filter(k => k !== kind));
  }
  async function save(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    let savedId = id;
    try {
      const result = await api<{ id: string }>(`/${userId}/kits${savedId ? '/' + savedId : ''}`, savedId ? 'PUT' : 'POST', draft);
      savedId = result.id; setId(savedId);
      for (const kind of kinds) {
        const file = files[kind];
        if (file) {
          await api(`/${userId}/kits/${savedId}/artwork/${kind}`, 'PUT',
            { filename: file.name, mime: file.type, data: await fileData(file) });
          setFiles(old => ({ ...old, [kind]: undefined }));
        } else if (removed.includes(kind)) {
          await api(`/${userId}/kits/${savedId}/artwork/${kind}`, 'DELETE');
        }
      }
      completed();
    } catch (e) {
      setError(`${savedId ? 'Kit details may already be saved. ' : ''}${e instanceof Error ? e.message : 'Unable to save kit.'}`);
    } finally { setBusy(false); }
  }
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget && !busy) close(); }}>
    <section className="profile-dialog panel" role="dialog" aria-modal="true" aria-label="Brand kit editor">
      <div className="profile-dialog-head"><h2>{kit ? 'Edit brand kit' : 'New brand kit'}</h2>
        <button className="button secondary" disabled={busy} onClick={close}>Close</button></div>
      <form className="profile-form" onSubmit={save}>
        <Field label="Kit name" value={draft.name} required change={name => setDraft(old => ({ ...old, name }))}/>
        <label className="check-row"><input type="checkbox" checked={draft.isDefault}
          onChange={e => setDraft(old => ({ ...old, isDefault: e.target.checked }))}/> Default brand kit</label>
        <div className="profile-section-title"><h3>Pantone swatches</h3>
          <button type="button" className="button secondary" disabled={draft.swatches.length >= 50}
            onClick={() => setDraft(old => ({ ...old, swatches: [...old.swatches, { name: '', pantone: '', hex: '#176a58' }] }))}>Add swatch</button></div>
        {draft.swatches.map((s, i) => <div className="swatch-editor" key={i}>
          <Field label="Color name" required value={s.name} change={name => swatch(i, { name })}/>
          <Field label="Pantone code" required value={s.pantone} change={pantone => swatch(i, { pantone })}/>
          <label className="profile-field">Color<input type="color" value={s.hex} onChange={e => swatch(i, { hex: e.target.value })}/></label>
          <button type="button" className="button secondary" onClick={() => setDraft(old => ({ ...old, swatches: old.swatches.filter((_, n) => n !== i) }))}>Remove</button>
        </div>)}
        <h3>Artwork</h3><p className="profile-hint">PNG or SVG, up to 10 MB per file.</p>
        {kinds.map(kind => {
          const existing = kit?.artwork.find(a => a.kind === kind);
          return <div className="artwork-field" key={kind}><label className="profile-field">{kindLabel(kind)}
            <input type="file" accept="image/png,image/svg+xml" onChange={e => selectFile(kind, e.target.files?.[0])}/></label>
            <span>{files[kind]?.name ?? (removed.includes(kind) ? 'Removed' : existing?.filename ?? 'No file')}</span>
            {(existing || files[kind]) && <button type="button" className="button secondary" onClick={() => {
              setFiles(old => ({ ...old, [kind]: undefined })); setRemoved(old => [...old.filter(k => k !== kind), kind]);
            }}>Remove artwork</button>}</div>;
        })}
        {error && <p className="profile-error" role="alert">{error}</p>}
        <div className="profile-dialog-head"><button type="button" className="button secondary" disabled={busy} onClick={close}>Cancel</button>
          <button className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Save brand kit'}</button></div>
      </form>
    </section></div>;
}

export function ProfileWorkspace() {
  const [people, setPeople] = useState<Person[]>([]);
  const [id, setId] = useState('');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [draft, setDraft] = useState({ displayName: '', contactEmail: '', phone: '', company: '', currency: 'USD' });
  const [editing, setEditing] = useState<Kit | 'new' | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const loadPeople = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const list = await api<Person[]>('');
      setPeople(list);
      const last = localStorage.getItem('threadform-profile-id');
      setId(old => old || list.find(p => p.id === last)?.id || list[0]?.id || '');
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load profiles.'); }
    finally { setLoading(false); }
  }, []);
  const loadProfile = useCallback(async (selected: string) => {
    if (!selected) return;
    setLoading(true); setError('');
    try {
      const p = await api<Profile>(`/${selected}`);
      setProfile(p); setDraft({ displayName: p.displayName, contactEmail: p.contactEmail ?? '',
        phone: p.phone ?? '', company: p.company ?? '', currency: p.currency });
      localStorage.setItem('threadform-profile-id', selected);
    } catch (e) { setProfile(null); setError(e instanceof Error ? e.message : 'Unable to load profile.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void loadPeople(); }, [loadPeople]);
  useEffect(() => { if (id) void loadProfile(id); }, [id, loadProfile]);
  async function saveProfile(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError(''); setMessage('');
    try { await api(`/${id}`, 'PUT', draft); setMessage('Profile saved.'); await loadProfile(id); void loadPeople(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to save profile.'); }
    finally { setBusy(false); }
  }
  async function archive(kit: Kit) {
    setBusy(true); setError(''); setMessage('');
    try {
      await api(`/${id}/kits/${kit.id}/archive`, 'PATCH', { archived: !kit.archived });
      setMessage(kit.archived ? 'Brand kit restored.' : 'Brand kit archived.'); await loadProfile(id);
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to update kit.'); }
    finally { setBusy(false); }
  }
  return <div className="studio-shell">
    <header className="topbar"><Link href="/" className="brand"><BrandMark/><span>Threadform <b>Studio</b></span></Link>
      <div className="top-divider"/><nav className="top-nav" aria-label="Workspace navigation">
        <Link href="/my-designs">My designs</Link><Link href="/gallery">Apparel gallery</Link>
        <Link className="nav-current" href="/profile">Profile & brand kits</Link><Link href="/orders">Orders</Link></nav></header>
    <main className="profile-workspace"><div className="gallery-heading"><div className="eyebrow"><span className="eyebrow-line"/> Workspace</div>
      <h1>Profile & brand kits</h1><p>Manage contact details, preferred currency and reusable brand assets.</p></div>
      <div className="profile-selector panel"><label className="profile-field">Local development profile
        <select value={id} disabled={loading || !people.length} onChange={e => { setMessage(''); setProfile(null); setId(e.target.value); }}>
          {!people.length && <option value="">No profiles available</option>}
          {people.map(p => <option key={p.id} value={p.id}>{p.displayName} · #{p.id}</option>)}</select></label>
        <p className="profile-hint">Profile selection is for the local workspace until sign-in is integrated.</p></div>
      {error && <p className="profile-error" role="alert">{error} <button className="button secondary"
        onClick={() => void (id ? loadProfile(id) : loadPeople())}>Retry</button></p>}
      {message && <p className="profile-success" role="status">{message}</p>}
      {loading && <p role="status">Loading profile…</p>}
      {!loading && !people.length && !error && <p className="profile-hint">No users found. Apply the optional sample profile seed or use an existing user.</p>}
      {profile && <div className="profile-layout">
        <section className="panel profile-card"><h2>Profile details</h2><form className="profile-form" onSubmit={saveProfile}>
          <Field label="Display name" required value={draft.displayName} change={displayName => setDraft(old => ({ ...old, displayName }))}/>
          <p className="profile-hint">Account email · {profile.email}</p>
          <Field label="Contact email" type="email" value={draft.contactEmail} change={contactEmail => setDraft(old => ({ ...old, contactEmail }))}/>
          <Field label="Phone" type="tel" value={draft.phone} change={phone => setDraft(old => ({ ...old, phone }))}/>
          <Field label="Company" value={draft.company} change={company => setDraft(old => ({ ...old, company }))}/>
          <label className="profile-field">Preferred currency<select value={draft.currency}
            onChange={e => setDraft(old => ({ ...old, currency: e.target.value }))}>
            {['USD','GBP','EUR','PKR'].map(c => <option key={c}>{c}</option>)}</select></label>
          <button className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
        </form></section>
        <section className="panel profile-card"><div className="profile-section-title"><div><h2>Brand kits</h2>
          <p className="profile-hint">Logos, neck labels and Pantone palettes.</p></div>
          <button className="button primary" onClick={() => setEditing('new')}><Icon name="plus" size={16}/> New kit</button></div>
          {!profile.kits.length && <p className="profile-hint">No brand kits yet.</p>}
          <div className="kit-list">{profile.kits.map(kit => <article className="kit-card" key={kit.id}>
            <div className="profile-section-title"><h3>{kit.name}</h3><span className="kit-badge">{kit.archived ? 'Archived' : kit.isDefault ? 'Default' : 'Active'}</span></div>
            <div className="kit-swatches">{kit.swatches.map((s, i) => <span key={i}><i style={{ background: s.hex }}/>{s.name} · {s.pantone}</span>)}</div>
            {kit.artwork.map(a => {
              const url = `${base}/${id}/kits/${kit.id}/artwork/${a.kind}` + (a.versionId ? `/versions/${a.versionId}` : '');
              return <div className="kit-artwork" key={a.kind}>
                <img className="profile-artwork" src={url} alt={kindLabel(a.kind)}/>
                <a className="profile-hint" href={url} download>{kindLabel(a.kind)} · {a.filename}</a>
              </div>;
            })}
            <div className="kit-actions">{!kit.archived && <button className="button secondary" onClick={() => setEditing(kit)}>Edit kit</button>}
              <button className="button secondary" disabled={busy} onClick={() => void archive(kit)}>{kit.archived ? 'Restore' : 'Archive'}</button></div>
          </article>)}</div>
        </section>
      </div>}
      {editing && <KitEditor userId={id} kit={editing === 'new' ? null : editing}
        makeDefault={!profile?.kits.some(k => !k.archived && k.isDefault)} close={() => setEditing(null)} completed={() => {
          setEditing(null); setMessage('Brand kit saved.'); void loadProfile(id);
        }}/>}
    </main>
  </div>;
}

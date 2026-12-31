'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

export type BrandSwatch = { name: string; pantone: string; hex: string };
type Kit = { id: string; name: string; isDefault: boolean; archived: boolean; swatches: BrandSwatch[];
  artwork: { kind: 'LOGO' | 'NECK_LABEL'; filename: string; versionId: string | null; mime?: string }[] };
export type AppliedKit = {
  name: string; swatches: BrandSwatch[]; logo?: string; neckLabel?: string;
  logoMime?: string; neckLabelMime?: string;
};

export function BrandKitPicker({ apply }: { apply: (kit: AppliedKit) => void }) {
  const [kits, setKits] = useState<Kit[]>([]);
  const [user, setUser] = useState('');
  const [selected, setSelected] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    const id = localStorage.getItem('threadform-profile-id');
    if (!id) { setLoading(false); return; }
    const abort = new AbortController();
    fetch(`/api/profiles/${id}`, { cache: 'no-store', signal: abort.signal }).then(async response => {
      if (!response.ok) throw new Error('Unable to load the selected profile.');
      const profile = await response.json() as { kits: Kit[] };
      const active = profile.kits.filter(k => !k.archived);
      if (abort.signal.aborted) return;
      setUser(id); setKits(active); setSelected(active.find(k => k.isDefault)?.id ?? active[0]?.id ?? '');
    }).catch(e => { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : 'Unable to load kits.'); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, []);
  const kit = kits.find(k => k.id === selected);
  return <div className="brand-picker">
    {loading ? <p>Loading brand kits…</p> : error ? <p role="alert">{error}</p> :
      !kits.length ? <p>Choose a profile and create a brand kit first.</p> : <>
        <label className="field-label">Brand kit<select value={selected} onChange={e => setSelected(e.target.value)}>
          {kits.map(k => <option key={k.id} value={k.id}>{k.name}{k.isDefault ? ' · Default' : ''}</option>)}</select></label>
        {kit && <><div className="kit-swatches">{kit.swatches.map((s, i) => <span key={i}><i style={{ background: s.hex }}/>{s.name} · {s.pantone}</span>)}</div>
          <p>Applying adds the kit palette and any available artwork to the canvas. Review artwork colors before production.</p>
          <button className="button primary" onClick={() => {
            const path = (kind: 'LOGO' | 'NECK_LABEL') => {
              const version = kit.artwork.find(a => a.kind === kind)?.versionId;
              return `/api/profiles/${user}/kits/${kit.id}/artwork/${kind}` + (version ? `/versions/${version}` : '');
            };
            apply({ name: kit.name, swatches: kit.swatches,
              logo: kit.artwork.some(a => a.kind === 'LOGO') ? path('LOGO') : undefined,
              neckLabel: kit.artwork.some(a => a.kind === 'NECK_LABEL') ? path('NECK_LABEL') : undefined,
              logoMime: kit.artwork.find(a => a.kind === 'LOGO')?.mime,
              neckLabelMime: kit.artwork.find(a => a.kind === 'NECK_LABEL')?.mime });
          }}>Apply brand kit</button></>}
      </>}
    <Link href="/profile" className="gallery-change-link">Manage profile & brand kits</Link>
  </div>;
}

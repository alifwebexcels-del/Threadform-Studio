'use client';

import Link from 'next/link';
import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { BrandMark, Icon } from '../studio/icons';
import { PublishedDesigns } from './published-designs';
import { emptyFilters as empty, filterGallery, invalidGsmRange, type GalleryFilters as Filters, type GalleryTemplate } from './gallery-domain';

const label = (s: string) => s.toLowerCase().replace(/[_-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
const money = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);

function Garment({ silhouette }: { silhouette: string }) {
  const gradient = useId();
  const kind = silhouette.toUpperCase();
  const hoodie = kind.includes('HOOD'), polo = kind.includes('POLO'), jersey = kind.includes('JERSEY');
  const body = hoodie
    ? 'M96 58 Q83 61 71 75 L35 150 61 164 82 125 78 225 Q130 239 182 225 L178 125 199 164 225 150 189 75 Q177 61 164 58 L153 51 Q130 65 107 51 Z'
    : 'M96 55 L67 64 Q58 68 52 80 L28 122 56 140 78 111 76 222 Q130 234 184 222 L182 111 204 140 232 122 208 80 Q202 68 193 64 L164 55 Q130 78 96 55 Z';
  return <svg viewBox="0 0 260 260" role="img" aria-label={`${label(silhouette)} illustration`}>
    <defs><linearGradient id={gradient} x1="0" x2="1" y1="0" y2="1">
      <stop stopColor="#86a495"/><stop offset="1" stopColor="#577564"/></linearGradient></defs>
    {hoodie && <path d="M96 61 Q87 15 130 12 Q173 15 164 61 L148 67 Q130 48 112 67 Z" fill="#72917f" stroke="#4e6b5b" strokeWidth="2"/>}
    <path d={body} fill={`url(#${gradient})`} stroke="#4e6b5b" strokeWidth="2" strokeLinejoin="round"/>
    {polo ? <path d="M96 55 L111 83 130 68 149 83 164 55 146 61 130 67 114 61 Z M130 68 V96"
      fill="#a9bcae" stroke="#4e6b5b" strokeWidth="2"/> :
      <path d="M96 55 Q130 83 164 55" fill="none" stroke="#b2c6b7" strokeWidth="5"/>}
    {hoodie && <path d="M103 169 Q130 162 157 169 L166 192 Q130 201 94 192 Z" fill="none" stroke="#4e6b5b" strokeWidth="2"/>}
    {jersey && <path d="M80 100 L180 100 180 114 80 114 Z" fill="#a9bcae" opacity=".8"/>}
    <path d="M80 216 Q130 226 180 216" fill="none" stroke="#4e6b5b" opacity=".6"/>
  </svg>;
}

export function Gallery() {
  const [items, setItems] = useState<GalleryTemplate[]>([]);
  const [filters, setFilters] = useState<Filters>(empty);
  const [sort, setSort] = useState('name');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/gallery', { cache: 'no-store' });
      if (!response.ok) throw new Error('Unable to load the apparel catalog. Check that the API is running.');
      setItems(await response.json() as GalleryTemplate[]);
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load the catalog.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  function change(key: keyof Filters, value: string) { setFilters(old => ({ ...old, [key]: value })); }
  const options = useMemo(() => ({
    silhouettes: [...new Set(items.map(t => t.silhouette))].sort(),
    fabrics: [...new Set(items.flatMap(t => t.fabric ? [t.fabric] : []))].sort(),
    methods: [...new Map(items.flatMap(t => t.methods).map(m => [m.code, m.name])).entries()].sort((a, b) => a[1].localeCompare(b[1])),
  }), [items]);
  const invalidRange = invalidGsmRange(filters);
  const visible = useMemo(() => filterGallery(items, filters, sort), [items, filters, sort]);
  const active = Object.values(filters).some(Boolean);
  return <div className="studio-shell gallery-shell">
    <header className="topbar">
      <Link href="/" className="brand"><BrandMark/><span>Threadform <b>Studio</b></span></Link><div className="top-divider"/>
      <nav className="top-nav" aria-label="Workspace navigation">
        <Link className="nav-current" href="/gallery">Apparel gallery</Link><Link href="/my-designs">My designs</Link>
        <Link href="/profile">Profile</Link><Link href="/orders">Orders</Link></nav>
    </header>
    <main className="gallery-workspace">
      <div className="gallery-heading"><div className="eyebrow"><span className="eyebrow-line"/> Apparel catalog</div>
        <h1>Find your garment</h1><p>Explore apparel templates and compare their specifications.</p></div>
      <PublishedDesigns/>
      <div className="gallery-layout">
        <aside className="gallery-filters panel">
          <div className="gallery-filter-heading"><h2><Icon name="sliders" size={18}/> Filters</h2>
            <button onClick={() => setFilters(empty)} disabled={!active}>Clear all</button></div>
          <label>Search<input value={filters.search} placeholder="Name, SKU or fabric" onChange={e => change('search', e.target.value)}/></label>
          <label>Silhouette<select value={filters.silhouette} onChange={e => change('silhouette', e.target.value)}>
            <option value="">All silhouettes</option>{options.silhouettes.map(s => <option key={s} value={s}>{label(s)}</option>)}</select></label>
          <label>Fabric<select value={filters.fabric} onChange={e => change('fabric', e.target.value)}>
            <option value="">All fabrics</option>{options.fabrics.map(s => <option key={s}>{s}</option>)}
            <option value="__unknown">Not specified</option></select></label>
          <fieldset><legend>GSM range</legend><div className="gallery-range">
            <input aria-label="Minimum GSM" type="number" min="1" placeholder="Min" value={filters.minGsm} onChange={e => change('minGsm', e.target.value)}/>
            <span>–</span><input aria-label="Maximum GSM" type="number" min="1" placeholder="Max" value={filters.maxGsm} onChange={e => change('maxGsm', e.target.value)}/></div>
            {invalidRange && <small role="alert">Minimum must be at most maximum.</small>}</fieldset>
          <label>Print method<select value={filters.method} onChange={e => change('method', e.target.value)}>
            <option value="">All methods</option>{options.methods.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></label>
          <label>MOQ tier<select value={filters.moq} onChange={e => change('moq', e.target.value)}>
            <option value="">All quantities</option><option value="small">Under 50 units</option>
            <option value="medium">50–199 units</option><option value="large">200+ units</option></select></label>
          <label>Estimated lead time<select value={filters.lead} onChange={e => change('lead', e.target.value)}>
            <option value="">Any lead time</option><option value="7">Up to 7 days</option><option value="14">8–14 days</option>
            <option value="30">15–30 days</option><option value="long">Over 30 days</option><option value="unknown">Not specified</option></select></label>
        </aside>
        <section className="gallery-results" aria-label="Gallery results">
          <div className="gallery-results-heading"><p aria-live="polite">{loading ? 'Loading templates…' : `${visible.length} templates`}</p>
            <label>Sort <select value={sort} onChange={e => setSort(e.target.value)}>
              <option value="name">Name</option><option value="price">Price</option><option value="gsm">GSM</option>
              <option value="moq">MOQ</option><option value="lead">Lead time</option></select></label></div>
          {error ? <div className="panel gallery-empty" role="alert"><p>{error}</p><button className="button secondary" onClick={() => void load()}>Retry</button></div> :
            !loading && !visible.length ? <div className="panel gallery-empty"><h2>No matching garments</h2>
              <p>{invalidRange ? 'Adjust the GSM range to see results.' : 'Try changing your filters or check the catalog in admin.'}</p>
              {active && <button className="button secondary" onClick={() => setFilters(empty)}>Clear filters</button>}</div> :
            <div className="gallery-grid">{visible.map(t => <article className="gallery-card panel" key={t.id}>
              <div className="gallery-art"><Garment silhouette={t.silhouette}/><span>{label(t.silhouette)}</span></div>
              <div className="gallery-card-body"><div className="gallery-sku">{t.sku}</div><h2>{t.name}</h2>
                <p>{t.fabric ?? 'Fabric not specified'} · {t.gsm} GSM</p>
                <div className="gallery-specs"><span>MOQ <b>{t.moq} units</b></span>
                  <span>Lead time <b>{t.leadTimeDays == null ? 'Not specified' : `${t.leadTimeDays} days`}</b></span></div>
                <div className="gallery-methods">{t.methods.length ? t.methods.map(m => <span key={m.code}>{m.name}</span>) : <span>No methods specified</span>}</div>
                <div className="gallery-card-footer"><strong>From {money(t.price)}</strong>
                  <Link href={`/studio?template=${encodeURIComponent(t.id)}`} className="button primary">Customize <Icon name="chevron" size={15}/></Link></div>
              </div></article>)}</div>}
        </section>
      </div>
    </main>
  </div>;
}

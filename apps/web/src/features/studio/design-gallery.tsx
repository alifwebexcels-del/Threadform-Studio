'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BrandMark, Icon } from './icons';
import { readDesignLibrary } from './design-library';
import { DesignPreview } from './design-preview';
import type { Design } from './model';

export function MyDesigns() {
  const [items, setItems] = useState<Design[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    try { setItems(readDesignLibrary()); }
    catch { setError('Saved designs could not be read from this browser.'); }
    finally { setLoading(false); }
  }, []);
  return <div className="studio-shell gallery-shell">
    <header className="topbar">
      <Link href="/gallery" className="brand"><BrandMark/><span>Threadform <b>Studio</b></span></Link>
      <div className="top-divider"/>
      <nav className="top-nav" aria-label="Workspace navigation">
        <Link href="/gallery">Apparel gallery</Link>
        <Link href="/my-designs" className="nav-current"><Icon name="folder" size={16}/> My designs</Link>
        <Link href="/profile">Profile</Link><Link href="/orders">Orders</Link>
      </nav>
    </header>
    <main className="gallery-workspace">
      <div className="gallery-heading"><div className="eyebrow"><span className="eyebrow-line"/> Design studio</div>
        <h1>My designs</h1><p>Open a design saved in this browser to continue editing.</p></div>
      {loading ? <p role="status">Loading designs…</p> : error ? <p role="alert">{error}</p> : !items.length
        ? <div className="panel gallery-empty"><h2>No saved designs yet</h2>
          <p>Choose an apparel or published design and save your edits to see it here.</p>
          <Link className="button primary" href="/gallery">Browse apparel</Link></div>
        : <div className="gallery-grid">{items.map(item => <article className="gallery-card panel" key={item.id}>
          <div className="gallery-art"><DesignPreview design={item}/></div>
          <div className="gallery-card-body"><div className="gallery-sku">{item.templateSku ?? 'Design'}</div>
            <h2>{item.name}</h2><p>{item.templateName ?? 'Garment design'}</p>
            <div className="gallery-card-footer"><Link className="button primary" href={`/studio?mine=${encodeURIComponent(item.id)}`}>
              Continue editing <Icon name="chevron" size={15}/></Link></div>
          </div>
        </article>)}</div>}
    </main>
  </div>;
}

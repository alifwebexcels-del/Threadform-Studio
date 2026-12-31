'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { fromCuratedDesign, type CuratedDesign } from '../studio/design-library';
import { DesignPreview } from '../studio/design-preview';
import { Icon } from '../studio/icons';

export function PublishedDesigns() {
  const [designs, setDesigns] = useState<CuratedDesign[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    fetch('/api/studio-designs', { cache: 'no-store', signal: abort.signal })
      .then(response => {
        if (!response.ok) throw new Error('Unable to load published designs.');
        return response.json() as Promise<CuratedDesign[]>;
      })
      .then(items => { if (!abort.signal.aborted) setDesigns(items); })
      .catch(() => { if (!abort.signal.aborted) setError(true); });
    return () => abort.abort();
  }, []);
  if (error) return <p className="color-caption">Published designs are currently unavailable.</p>;
  if (!designs.length) return null;
  return <section className="published-designs" aria-label="Published designs">
    <div className="gallery-heading"><h2>Published designs</h2><p>Choose a ready-made design to customize.</p></div>
    <div className="gallery-grid">{designs.map(item => <article className="gallery-card panel" key={item.id}>
      <div className="gallery-art"><DesignPreview design={fromCuratedDesign(item)}/></div>
      <div className="gallery-card-body"><div className="gallery-sku">{item.templateSku}</div>
        <h2>{item.name}</h2><p>{item.templateName}</p>
        <div className="gallery-card-footer"><Link className="button primary" href={`/studio?design=${encodeURIComponent(item.id)}`}>
          Customize <Icon name="chevron" size={15}/></Link></div>
      </div>
    </article>)}</div>
  </section>;
}

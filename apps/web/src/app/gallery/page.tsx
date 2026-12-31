import type { Metadata } from 'next';
import { Gallery } from '../../features/gallery/gallery';
import './gallery.css';

export const metadata: Metadata = { title: 'Apparel Gallery | Threadform Studio' };
export default function GalleryPage() { return <Gallery/>; }

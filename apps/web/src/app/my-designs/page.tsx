import type { Metadata } from 'next';
import { MyDesigns } from '../../features/studio/design-gallery';
import '../gallery/gallery.css';

export const metadata: Metadata = { title: 'My Designs | Threadform Studio' };
export default function MyDesignsPage() { return <MyDesigns/>; }

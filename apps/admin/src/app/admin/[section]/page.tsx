import { notFound } from 'next/navigation';
import { AdminView } from '../../../features/admin/admin-view';
import { sections, type AdminSection } from '../../../features/admin/admin-data';

export default async function AdminSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (section === 'overview' || !sections.some((item) => item.id === section)) notFound();
  return <AdminView section={section as AdminSection} />;
}

import { redirect } from 'next/navigation';
import { Studio } from '../../features/studio/studio';

export default async function StudioPage({ searchParams }: {
  searchParams: Promise<{ design?: string; mine?: string; template?: string }>;
}) {
  const params = await searchParams;
  if (!params.design && !params.mine && !params.template) redirect('/gallery');
  return <Studio/>;
}

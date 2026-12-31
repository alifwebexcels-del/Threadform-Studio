import { redirect } from 'next/navigation';

export default async function Home({ searchParams }: {
  searchParams: Promise<{ template?: string }>;
}) {
  const { template } = await searchParams;
  redirect(template ? `/studio?template=${encodeURIComponent(template)}` : '/gallery');
}

import { redirect } from 'next/navigation';

export default async function TrickSlugRedirectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  redirect(`/concept-lab/${encodeURIComponent(slug)}`);
}

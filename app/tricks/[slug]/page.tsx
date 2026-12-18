import { redirect } from 'next/navigation';

export default async function TrickSlugRedirectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug).replace(/^trick-/, 'concept-');
  redirect(`/concept-lab/${encodeURIComponent(decoded)}`);
}

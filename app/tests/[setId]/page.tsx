import type { Metadata } from 'next';
import TestPlayer from '../../../components/prepare/TestPlayer';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'টেস্ট — OwlPrep প্রস্তুতি',
  description: 'টপিক টেস্ট, বিষয়ভিত্তিক সেট আর আসল পরীক্ষার মতো ফুল মক টেস্ট।',
  robots: { index: false, follow: true },
};

export default async function TestPage({
  params,
}: {
  params: Promise<{ setId: string }>;
}) {
  const { setId } = await params;
  return <TestPlayer setId={decodeURIComponent(setId)} />;
}

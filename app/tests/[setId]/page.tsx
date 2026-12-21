import type { Metadata } from 'next';
import TestPlayer from '../../../components/prepare/TestPlayer';
import { connectDb } from '../../../lib/db';
import TestSet from '../../../lib/models/TestSet';
import { PREPARE_TRACKS, getSeedBlueprint, formatNegativeBn } from '../../../lib/prepare/blueprints';
import { toBnDigits } from '../../../lib/bn-digits';
import { buildCanonicalAlternates } from '../../../lib/seo/metadata';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ setId: string }>;
}): Promise<Metadata> {
  const { setId } = await params;
  const slug = decodeURIComponent(setId);
  let title = 'টেস্ট — OwlPrep প্রস্তুতি';
  let description = 'টপিক টেস্ট, বিষয়ভিত্তিক সেট আর আসল পরীক্ষার মতো ফুল মক টেস্ট।';

  try {
    await connectDb();
    const set: any = await TestSet.findOne({ slug })
      .select('titleBn level questionIds durationMinutes negativeMark trackSlug')
      .lean();
    if (set) {
      title = `${set.titleBn} | OwlPrep`;
      description = `${toBnDigits(set.questionIds?.length || 0)}টা প্রশ্ন · ${toBnDigits(set.durationMinutes)} মিনিট · প্রতি ভুলে ${formatNegativeBn(set.negativeMark)} নম্বর। আসল পরীক্ষার মতো ফুল টেস্ট সবার জন্য একই সেটে।`;
    } else {
      const tracksByLength = [...PREPARE_TRACKS].sort((a, b) => b.slug.length - a.slug.length);
      for (const prefix of ['mock-', 'subject-']) {
        if (!slug.startsWith(prefix)) continue;
        const rest = slug.slice(prefix.length);
        const track = tracksByLength.find((t) => rest.startsWith(`${t.slug}-`));
        const blueprint = track ? getSeedBlueprint(track.slug) : null;
        if (track && blueprint) {
          title = `${track.labelBn} ফুল মক টেস্ট | OwlPrep`;
          description = `${toBnDigits(blueprint.totalQuestions)}টা প্রশ্ন · ${toBnDigits(blueprint.durationMinutes)} মিনিট · প্রতি ভুলে ${formatNegativeBn(blueprint.negativeMark)} নম্বর।`;
        }
        break;
      }
    }
  } catch {
    /* keep generic metadata */
  }

  return {
    title,
    description,
    alternates: buildCanonicalAlternates(`/tests/${encodeURIComponent(slug)}`),
    robots: { index: false, follow: false },
    openGraph: { title, description, type: 'website' },
  };
}

export default async function TestPage({
  params,
}: {
  params: Promise<{ setId: string }>;
}) {
  const { setId } = await params;
  return <TestPlayer setId={decodeURIComponent(setId)} />;
}

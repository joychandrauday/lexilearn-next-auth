import fs from 'node:fs';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import { connectDb } from '../../../lib/db';
import TestSet from '../../../lib/models/TestSet';
import { PREPARE_TRACKS, getSeedBlueprint, formatNegativeBn } from '../../../lib/prepare/blueprints';
import { toBnDigits } from '../../../lib/bn-digits';

export const alt = 'OwlPrep টেস্ট';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const runtime = 'nodejs';

function loadFonts() {
  try {
    const regular = fs.readFileSync(path.join(process.cwd(), 'public', 'fonts', 'HindSiliguri-Regular.ttf'));
    const bold = fs.readFileSync(path.join(process.cwd(), 'public', 'fonts', 'HindSiliguri-Bold.ttf'));
    return [
      { name: 'HindSiliguri', data: regular, weight: 400 as const, style: 'normal' as const },
      { name: 'HindSiliguri', data: bold, weight: 700 as const, style: 'normal' as const },
    ];
  } catch {
    return [];
  }
}

/** Track slug from a set slug: mock-{track}-{n} / subject-{track}-{subject}-{n}. */
function trackSlugFromSetSlug(setId: string): string | null {
  const tracksByLength = [...PREPARE_TRACKS].sort((a, b) => b.slug.length - a.slug.length);
  for (const prefix of ['mock-', 'subject-']) {
    if (!setId.startsWith(prefix)) continue;
    const rest = setId.slice(prefix.length);
    for (const t of tracksByLength) {
      if (rest.startsWith(`${t.slug}-`)) return t.slug;
    }
  }
  return null;
}

export default async function TestOgImage({
  params,
}: {
  params: Promise<{ setId: string }>;
}) {
  const { setId } = await params;
  const slug = decodeURIComponent(setId);
  const fonts = loadFonts();

  let title = 'OwlPrep টেস্ট';
  let meta = 'আসল পরীক্ষার মতো সময় ও নেগেটিভ মার্কিং';
  let kicker = 'OwlPrep প্রস্তুতি';

  try {
    await connectDb();
    const set: any = await TestSet.findOne({ slug })
      .select('titleBn level questionIds durationMinutes negativeMark trackSlug categorySlug')
      .lean();
    if (set) {
      const track = set.trackSlug ? PREPARE_TRACKS.find((t) => t.slug === set.trackSlug) : null;
      title = set.titleBn || title;
      kicker =
        set.level === 'mock'
          ? 'ফুল মক টেস্ট'
          : set.level === 'subject'
            ? 'বিষয়ভিত্তিক সেট'
            : 'টপিক টেস্ট';
      if (track) kicker += ` · ${track.labelBn}`;
      meta = `${toBnDigits(set.questionIds?.length || 0)}টা প্রশ্ন · ${toBnDigits(set.durationMinutes)} মিনিট · নেগেটিভ ${formatNegativeBn(set.negativeMark)}`;
    } else {
      // Set not generated yet (lazy on first open): render from the blueprint.
      const trackSlug = trackSlugFromSetSlug(slug);
      const blueprint = trackSlug ? getSeedBlueprint(trackSlug) : null;
      const track = trackSlug ? PREPARE_TRACKS.find((t) => t.slug === trackSlug) : null;
      if (blueprint && track) {
        const setNumber = slug.match(/-(\d+)$/)?.[1];
        title = `${track.labelBn} — ফুল মক টেস্ট সেট ${toBnDigits(Number(setNumber || 1))}`;
        kicker = 'ফুল মক টেস্ট';
        meta = `${toBnDigits(blueprint.totalQuestions)}টা প্রশ্ন · ${toBnDigits(blueprint.durationMinutes)} মিনিট · নেগেটিভ ${formatNegativeBn(blueprint.negativeMark)}`;
      }
    }
  } catch {
    /* fall through to generic card */
  }

  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#0F766E',
          padding: '64px 80px',
          fontFamily: fonts.length ? 'HindSiliguri' : 'sans-serif',
          color: '#ffffff',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: '24px', fontWeight: 700, color: '#C5A880', letterSpacing: '0.04em', marginBottom: '28px' }}>
            {kicker}
          </div>
          <div style={{ fontSize: '60px', fontWeight: 700, lineHeight: 1.25, color: '#ffffff' }}>{title}</div>
          <div style={{ fontSize: '30px', color: '#ccfbf1', lineHeight: 1.45, marginTop: '20px' }}>{meta}</div>
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(255,255,255,0.25)',
            paddingTop: '22px',
            fontSize: '24px',
            fontWeight: 700,
          }}
        >
          <div style={{ color: '#C5A880' }}>{`growwithowl.com/tests/${slug}`}</div>
          <div style={{ color: '#ccfbf1' }}>OwlPrep</div>
        </div>
      </div>
    ),
    { ...size, fonts: fonts.length ? fonts : undefined }
  );
}

import fs from 'node:fs';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import { getCategory, getDefaultTrackSlug, getSeedBlueprint, formatNegativeBn } from '../../../../lib/prepare/blueprints';
import { toBnDigits } from '../../../../lib/bn-digits';

export const alt = 'OwlPrep ফুল মক টেস্ট';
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

export default async function MockOgImage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const cat = getCategory(category);
  const blueprint = getSeedBlueprint(getDefaultTrackSlug(category) || undefined);
  const fonts = loadFonts();

  const meta = blueprint
    ? `${toBnDigits(blueprint.totalQuestions)}টা প্রশ্ন · ${toBnDigits(blueprint.durationMinutes)} মিনিট · নেগেটিভ ${formatNegativeBn(blueprint.negativeMark)}`
    : 'আসল পরীক্ষার মতো সময় ও নেগেটিভ মার্কিং';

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
            {`${cat?.labelBn || ''} প্রস্তুতি · ফুল মক টেস্ট`}
          </div>
          <div style={{ fontSize: '68px', fontWeight: 700, lineHeight: 1.2, color: '#ffffff', marginBottom: '24px' }}>
            আসল পরীক্ষার মতো মক দাও
          </div>
          <div style={{ fontSize: '30px', color: '#ccfbf1', lineHeight: 1.45 }}>{meta}</div>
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
          <div style={{ color: '#C5A880' }}>{`growwithowl.com/prepare/${category}/mock`}</div>
          <div style={{ color: '#ccfbf1' }}>OwlPrep</div>
        </div>
      </div>
    ),
    { ...size, fonts: fonts.length ? fonts : undefined }
  );
}

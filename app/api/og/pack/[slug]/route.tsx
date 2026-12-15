import { NextRequest } from 'next/server';
import { ImageResponse } from 'next/og';
import { connectDb } from '../../../../../lib/db';
import Pack from '../../../../../lib/models/Pack';
import { loadOgFonts } from '../../../../../lib/og-fonts';
import { toBnDigits } from '../../../../../lib/bn-digits';

/**
 * /api/og/pack/repeat-gk-1?size=og  -> 1200x630 link preview
 * /api/og/pack/repeat-gk-1?size=fb  -> 1080x1350 Facebook post
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const isFb = new URL(req.url).searchParams.get('size') === 'fb';
  const width = isFb ? 1080 : 1200;
  const height = isFb ? 1350 : 630;
  const k = isFb ? 1.25 : 1;

  await connectDb();
  const pack = await Pack.findOne({ slug }).lean();
  const title = (pack as any)?.titleBn || 'রিপিট রাডার';
  const count = ((pack as any)?.sourceIds || []).length;

  const fonts = await loadOgFonts(req);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundImage: 'linear-gradient(135deg, #041410 0%, #064e3b 55%, #0f172a 100%)',
          padding: `${60 * k}px ${72 * k}px`,
          fontFamily: fonts.length ? 'HindSiliguri' : 'sans-serif',
          color: '#ffffff',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              fontSize: 26 * k,
              fontWeight: 700,
              color: '#6ee7b7',
              letterSpacing: '0.04em',
              marginBottom: 30 * k,
            }}
          >
            🦉 OWLPREP · GROW WITH OWL
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              backgroundColor: 'rgba(251, 191, 36, 0.16)',
              border: '1px solid rgba(251, 191, 36, 0.45)',
              borderRadius: 999,
              padding: `${10 * k}px ${24 * k}px`,
              fontSize: 26 * k,
              fontWeight: 700,
              color: '#fbbf24',
              alignSelf: 'flex-start',
              marginBottom: 26 * k,
            }}
          >
            রিপিট রাডার
          </div>

          <div
            style={{
              fontSize: 70 * k,
              fontWeight: 700,
              lineHeight: 1.2,
              color: '#ffffff',
              marginBottom: 24 * k,
            }}
          >
            {title}
          </div>

          <div style={{ fontSize: 32 * k, color: '#d1fae5', lineHeight: 1.4 }}>
            {`${toBnDigits(count)}টা প্রশ্ন · বিগত বছরের আসল পরীক্ষা ও সালের ট্যাগসহ`}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(255,255,255,0.18)',
            paddingTop: 22 * k,
            fontSize: 26 * k,
            fontWeight: 700,
          }}
        >
          <div style={{ color: '#fbbf24' }}>{`growwithowl.com/packs/${slug}`}</div>
          <div style={{ color: '#94a3b8' }}>উত্তর পেজে</div>
        </div>
      </div>
    ),
    { width, height, fonts: fonts.length ? fonts : undefined }
  );
}

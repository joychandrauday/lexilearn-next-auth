import { NextRequest } from 'next/server';
import { ImageResponse } from 'next/og';
import { connectDb } from '../../../../../lib/db';
import DateEvent from '../../../../../lib/models/DateEvent';
import { isValidDateStr } from '../../../../../lib/today';
import { dhakaDateLabelFromStr } from '../../../../../lib/date-dhaka';
import { loadOgFonts } from '../../../../../lib/og-fonts';

/**
 * Bangla-first OG card for "আজকের দিন".
 * /api/og/today/2026-12-16?size=og  -> 1200x630 (link preview)
 * /api/og/today/2026-12-16?size=fb  -> 1080x1350 (Facebook post)
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ date: string }> }
) {
  const { date } = await params;
  if (!isValidDateStr(date)) {
    return new Response('Invalid date', { status: 400 });
  }

  const isFb = new URL(req.url).searchParams.get('size') === 'fb';
  const width = isFb ? 1080 : 1200;
  const height = isFb ? 1350 : 630;
  const k = isFb ? 1.25 : 1;

  await connectDb();
  const events = await DateEvent.find({ monthDay: date.slice(5), verified: true })
    .sort({ priority: -1 })
    .limit(3)
    .lean();

  // Bangla-capable font (next/og's default font has no Bengali glyphs).
  const fonts = await loadOgFonts(req);

  const dateLabel = dhakaDateLabelFromStr(date, { day: 'numeric', month: 'long' });
  const titles = (events as any[]).map((e) => e.titleBn).slice(0, 3);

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
              marginBottom: 34 * k,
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
            আজকের দিন
          </div>

          <div
            style={{
              fontSize: 78 * k,
              fontWeight: 700,
              lineHeight: 1.15,
              color: '#ffffff',
              marginBottom: 30 * k,
            }}
          >
            {dateLabel}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 * k }}>
            {titles.length ? (
              titles.map((t, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 14,
                    fontSize: 34 * k,
                    fontWeight: 400,
                    color: '#d1fae5',
                    lineHeight: 1.35,
                  }}
                >
                  <span style={{ color: '#fbbf24', fontWeight: 700 }}>•</span>
                  <span>{t}</span>
                </div>
              ))
            ) : (
              <div style={{ fontSize: 34 * k, color: '#d1fae5' }}>
                বারবার আসা GK ও বিগত বছরের প্রশ্ন
              </div>
            )}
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
          <div style={{ color: '#fbbf24' }}>growwithowl.com/today</div>
          <div style={{ color: '#94a3b8' }}>উত্তর ও ব্যাখ্যা পেজে</div>
        </div>
      </div>
    ),
    { width, height, fonts: fonts.length ? fonts : undefined }
  );
}

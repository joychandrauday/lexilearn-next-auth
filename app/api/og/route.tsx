import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';

export const runtime = 'edge';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const title = (searchParams.get('title') || 'OwlPrep — বিসিএস, ব্যাংক ও সরকারি চাকরি প্রস্তুতি').slice(0, 90);
  const sub = (searchParams.get('sub') || 'যাচাই করা বিগত প্রশ্ন, টপিক নোট, সার্কুলার ও দৈনিক অনুশীলন').slice(0, 120);
  const badge = (searchParams.get('badge') || 'OwlPrep · Grow With Owl').slice(0, 40);

  return new ImageResponse(
    (
      <div
        style={{
          width: '1200px',
          height: '675px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#FFF9EE',
          padding: '56px 64px',
          borderTop: '14px solid #0B5A54',
          borderBottom: '8px solid #C5A880',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              backgroundColor: '#0B5A54',
              color: '#FFF9EE',
              padding: '10px 22px',
              borderRadius: '999px',
              fontSize: '24px',
              fontWeight: 700,
            }}
          >
            {badge}
          </div>
          <div style={{ fontSize: '24px', fontWeight: 700, color: '#0B5A54' }}>
            growwithowl.com
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '1040px' }}>
          <div
            style={{
              fontSize: '52px',
              fontWeight: 800,
              color: '#1A2E2A',
              lineHeight: 1.25,
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: '28px',
              fontWeight: 500,
              color: '#3F5550',
              lineHeight: 1.4,
            }}
          >
            {sub}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '2px solid #E6D8BF',
            paddingTop: '24px',
            fontSize: '22px',
            color: '#6E5636',
            fontWeight: 700,
          }}
        >
          <div>OwlPrep — Verified Exam Prep</div>
          <div>BCS · Combined Bank · BB AD · Primary · NTRCA</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 675,
    }
  );
}

import fs from 'node:fs';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import { connectDb } from '../../../../../lib/db';
import QuestionBankItem from '../../../../../lib/models/QuestionBank';
import { getCategory } from '../../../../../lib/prepare/blueprints';
import { publishableFilter } from '../../../../../lib/prepare/queries';
import {
  bankCategoryForPrepareSlug,
  getPrepareSubject,
  getPrepareTopic,
  topicDisplayLabel,
} from '../../../../../lib/prepare/taxonomy';
import { toBnDigits } from '../../../../../lib/bn-digits';

export const alt = 'OwlPrep প্রস্তুতি';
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

export default async function TopicOgImage({
  params,
}: {
  params: Promise<{ category: string; subject: string; topic: string }>;
}) {
  const { category, subject, topic } = await params;
  const cat = getCategory(category);
  const subj = getPrepareSubject(subject);
  const topicObj = getPrepareTopic(topic);

  let count = 0;
  try {
    if (cat && topicObj) {
      await connectDb();
      const bankCat = bankCategoryForPrepareSlug(category);
      count = await QuestionBankItem.countDocuments(
        publishableFilter({
          ...(bankCat ? { category: bankCat } : {}),
          subjectCanonical: subj?.canonical,
          topicCanonical: topicObj.canonical,
        })
      );
    }
  } catch {
    count = 0;
  }

  const fonts = loadFonts();
  const title = topicDisplayLabel(topicObj, 'OwlPrep প্রস্তুতি');
  const kicker = `${cat?.labelBn || ''} প্রস্তুতি${subj ? ` · ${subj.labelBn}` : ''}`;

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
          <div style={{ fontSize: '68px', fontWeight: 700, lineHeight: 1.2, color: '#ffffff', marginBottom: '24px' }}>
            {title}
          </div>
          <div style={{ fontSize: '30px', color: '#ccfbf1', lineHeight: 1.45 }}>
            বিগত বছরের যাচাই করা প্রশ্ন, নোট ও টপিক টেস্ট — এক পেজে
          </div>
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
          <div style={{ color: '#C5A880' }}>{`growwithowl.com/prepare/${category}/${subject}/${topic}`}</div>
          <div style={{ color: '#ccfbf1' }}>{count > 0 ? `${toBnDigits(count)}টা প্রশ্ন` : 'OwlPrep'}</div>
        </div>
      </div>
    ),
    { ...size, fonts: fonts.length ? fonts : undefined }
  );
}

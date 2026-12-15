import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import AspirantItem from '../../../../lib/models/AspirantItem';
import { getPrepareSubject, getPrepareTopic } from '../../../../lib/prepare/taxonomy';
import { mapToSiteSubject } from '../../../../lib/question-bank-taxonomy';
import { getRequestUserEmail } from '../../../../lib/request-user';

export const dynamic = 'force-dynamic';

/** POST /api/prepare/save-topic — save a topic hub into the user's notebook. */
export async function POST(req: NextRequest) {
  try {
    const email = await getRequestUserEmail(req);
    if (!email) {
      return NextResponse.json({ success: false, error: 'লগইন করো আগে, তারপর নোটবুকে রাখা যাবে' }, { status: 401 });
    }
    const body = await req.json().catch(() => ({}));
    const topic = getPrepareTopic(String(body.topicKey || ''));
    if (!topic) {
      return NextResponse.json({ success: false, error: 'টপিকটি পাওয়া যায়নি' }, { status: 404 });
    }
    await connectDb();
    const subject = getPrepareSubject(topic.subjectKey);
    await AspirantItem.create({
      userEmail: email,
      title: topic.labelBn,
      content: `${topic.labelBn}\n\nপ্রস্তুতি পেজ: /prepare/${body.categorySlug || 'bcs'}/${topic.subjectKey}/${topic.key}`,
      secondaryText: topic.labelBn,
      mnemonic: '',
      subject: mapToSiteSubject(subject?.canonical),
      category: 'টপিক প্রস্তুতি',
      tags: [topic.labelBn, subject?.labelBn || ''].filter(Boolean),
      targetExam: String(body.categorySlug || 'BCS').toUpperCase(),
      priority: 'medium',
      isMastered: false,
      reviewCount: 0,
    });
    return NextResponse.json({ success: true, message: 'টপিকটি নোটবুকে রাখা হয়েছে!' });
  } catch (err: any) {
    console.error('POST /api/prepare/save-topic error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}

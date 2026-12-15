import { NextRequest, NextResponse } from 'next/server';
import { generateWeakTestSet } from '../../../../lib/prepare/test-sets';
import { getRequestUserEmail } from '../../../../lib/request-user';

export const dynamic = 'force-dynamic';

/**
 * POST /api/tests/generate { level: 'weak' }
 * "দুর্বল টপিক থেকে টেস্ট" — needs login (weakness comes from attempts).
 * Topic/subject/mock sets are opened by slug via GET /api/tests/[setId].
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    if (body.level !== 'weak') {
      return NextResponse.json({ success: false, error: 'শুধু weak টেস্ট এখান থেকে তৈরি করা যায়' }, { status: 400 });
    }
    const email = await getRequestUserEmail(req);
    if (!email) {
      return NextResponse.json(
        { success: false, error: 'দুর্বল টপিকের টেস্ট পেতে লগইন করো — তোমার ভুলগুলো থেকে দুর্বল টপিক বের করা হবে।' },
        { status: 401 }
      );
    }
    const set = await generateWeakTestSet(email);
    if (!set) {
      return NextResponse.json(
        { success: false, error: 'এখনো কোনো টপিকে ৫টার বেশি চেষ্টা হয়নি — আগে কিছু টেস্ট দাও, তারপর এখান থেকে দুর্বল টপিকের টেস্ট পাবে।' },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, slug: set.slug, titleBn: set.titleBn, totalQuestions: set.questionIds.length });
  } catch (err: any) {
    console.error('POST /api/tests/generate error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}

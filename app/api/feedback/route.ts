import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../lib/db';
import { getRequestUserEmail } from '../../../lib/request-user';
import FeedbackRequest, {
  FEEDBACK_TYPES,
  type FeedbackType,
} from '../../../lib/models/FeedbackRequest';
import { checkRateLimit } from '../../../lib/rate-limit';

export const runtime = 'nodejs';

function normalizeTitle(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

function similarity(a: string, b: string): number {
  const setA = new Set(normalizeTitle(a));
  const setB = new Set(normalizeTitle(b));
  if (!setA.size || !setB.size) return 0;
  let overlap = 0;
  for (const w of setA) if (setB.has(w)) overlap += 1;
  return overlap / Math.min(setA.size, setB.size);
}

/** GET /api/feedback - my requests (login required). */
export async function GET(req: NextRequest) {
  const email = await getRequestUserEmail(req);
  if (!email) {
    return NextResponse.json({ success: false, error: 'লগইন করুন আগে' }, { status: 401 });
  }
  try {
    await connectDb();
    const items = await FeedbackRequest.find({ requesterEmail: email })
      .sort({ createdAt: -1 })
      .limit(60)
      .lean();
    return NextResponse.json({ success: true, items });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}

/** POST /api/feedback - submit a request (login required, rate limited). */
export async function POST(req: NextRequest) {
  const email = await getRequestUserEmail(req);
  if (!email) {
    return NextResponse.json({ success: false, error: 'ফিডব্যাক পাঠাতে লগইন করুন' }, { status: 401 });
  }

  const hourly = checkRateLimit(`feedback:hour:${email}`, 5, 60 * 60 * 1000);
  if (!hourly.ok) {
    return NextResponse.json(
      { success: false, error: 'এক ঘণ্টায় সর্বোচ্চ ৫টি ফিডব্যাক পাঠানো যায় — কিছুক্ষণ পরে চেষ্টা করুন' },
      { status: 429 }
    );
  }
  const daily = checkRateLimit(`feedback:day:${email}`, 20, 24 * 60 * 60 * 1000);
  if (!daily.ok) {
    return NextResponse.json(
      { success: false, error: 'আজকের ফিডব্যাক সীমা শেষ হয়েছে — আগামীকাল আবার চেষ্টা করুন' },
      { status: 429 }
    );
  }

  try {
    await connectDb();
    const body = await req.json().catch(() => ({}));
    const type = String(body.type || '') as FeedbackType;
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    const exam = String(body.exam || '').trim().slice(0, 80);
    const track = String(body.track || '').trim().slice(0, 80);

    if (!FEEDBACK_TYPES.includes(type)) {
      return NextResponse.json({ success: false, error: 'ফিডব্যাকের ধরন বাছাই করুন' }, { status: 400 });
    }
    if (title.length < 3 || title.length > 160) {
      return NextResponse.json({ success: false, error: 'শিরোনাম ৩–১৬০ অক্ষরের হতে হবে' }, { status: 400 });
    }
    if (description.length < 10 || description.length > 4000) {
      return NextResponse.json({ success: false, error: 'বিবরণ ১০–৪০০০ অক্ষরের হতে হবে' }, { status: 400 });
    }

    if (!body.force) {
      const recent = await FeedbackRequest.find({
        requesterEmail: email,
        status: { $nin: ['done', 'rejected'] },
        createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
      })
        .select('title status type')
        .lean();
      const duplicate = (recent as any[]).find((r) => similarity(r.title, title) >= 0.7);
      if (duplicate) {
        return NextResponse.json(
          {
            success: false,
            duplicate: true,
            error: 'একই ধরনের অনুরোধ আগেই পাঠানো হয়েছে — চাইলে সেটির সাথে যোগাযোগ করুন, অথবা নতুন করে পাঠাতে "তবুও পাঠান" চাপুন',
            candidate: { id: String(duplicate._id), title: duplicate.title, status: duplicate.status },
          },
          { status: 409 }
        );
      }
    }

    const doc = await FeedbackRequest.create({
      requesterEmail: email,
      requesterName: String(body.name || '').trim().slice(0, 80),
      type,
      title,
      description,
      exam,
      track,
      status: 'new',
      priority: 'normal',
      statusHistory: [{ status: 'new', note: 'আপনার অনুরোধ জমা হয়েছে', by: email, at: new Date() }],
    });

    return NextResponse.json({ success: true, request: doc }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}

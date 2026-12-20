import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import NewsletterSubscriber from '../../../../lib/models/NewsletterSubscriber';
import SubscriberLead from '../../../../lib/models/SubscriberLead';
import { checkRateLimit } from '../../../../lib/rate-limit';

export const runtime = 'nodejs';

/** POST /api/newsletter/subscribe - public newsletter opt-in. */
export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const limit = checkRateLimit(`newsletter:${ip}`, 10, 60 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json({ success: false, error: 'অনেকবার চেষ্টা হয়েছে — পরে আবার করুন' }, { status: 429 });
  }

  try {
    await connectDb();
    const body = await req.json().catch(() => ({}));
    const email = String(body.email || '').toLowerCase().trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ success: false, error: 'সঠিক ইমেইল ঠিকানা দিন' }, { status: 400 });
    }
    const segments = Array.isArray(body.segments)
      ? body.segments.map((s: any) => String(s).trim()).filter(Boolean).slice(0, 10)
      : String(body.segment || '').trim()
        ? [String(body.segment).trim()]
        : [];

    const update: Record<string, any> = {
      $set: { status: 'active', unsubscribedAt: null },
      $setOnInsert: {
        subscribedAt: new Date(),
        source: String(body.source || 'website').slice(0, 80),
        ...(body.name ? { name: String(body.name).slice(0, 80) } : {}),
      },
    };
    if (segments.length) update.$addToSet = { segments: { $each: segments } };

    const sub = await NewsletterSubscriber.findOneAndUpdate({ email }, update, {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
    });

    await SubscriberLead.findOneAndUpdate(
      { email },
      { $set: { source: 'newsletter' }, $setOnInsert: { targetExam: segments[0] || 'bcs' } },
      { upsert: true }
    );

    return NextResponse.json({ success: true, email: sub.email, status: sub.status });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}

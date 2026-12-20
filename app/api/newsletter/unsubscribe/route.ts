import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import NewsletterSubscriber from '../../../../lib/models/NewsletterSubscriber';

export const runtime = 'nodejs';

/** POST /api/newsletter/unsubscribe { token } - one-click token unsubscribe. */
export async function POST(req: NextRequest) {
  try {
    await connectDb();
    const body = await req.json().catch(() => ({}));
    const token = String(body.token || '').trim();
    if (!token) return NextResponse.json({ success: false, error: 'টোকেন নেই' }, { status: 400 });

    const sub = await NewsletterSubscriber.findOneAndUpdate(
      { token },
      { $set: { status: 'unsubscribed', unsubscribedAt: new Date() } },
      { new: true }
    ).lean();
    if (!sub) return NextResponse.json({ success: false, error: 'লিংকটি সঠিক নয়' }, { status: 404 });

    const [local, domain] = String((sub as any).email).split('@');
    return NextResponse.json({
      success: true,
      email: `${local.slice(0, 2)}***@${domain}`,
      status: 'unsubscribed',
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}

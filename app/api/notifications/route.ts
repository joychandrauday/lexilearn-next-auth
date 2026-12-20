import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../lib/db';
import { getRequestUserEmail } from '../../../lib/request-user';
import Notification from '../../../lib/models/Notification';

export const runtime = 'nodejs';

/** GET /api/notifications - my notification center + unread count. */
export async function GET(req: NextRequest) {
  const email = await getRequestUserEmail(req);
  if (!email) return NextResponse.json({ success: false, error: 'লগইন করুন' }, { status: 401 });
  try {
    await connectDb();
    const limit = Math.min(50, Math.max(1, Number(new URL(req.url).searchParams.get('limit') || 20)));
    const [items, unreadCount] = await Promise.all([
      Notification.find({ recipientEmail: email }).sort({ createdAt: -1 }).limit(limit).lean(),
      Notification.countDocuments({ recipientEmail: email, readAt: null }),
    ]);
    return NextResponse.json({ success: true, items, unreadCount });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}

/** PATCH /api/notifications - mark one ({ id }) or all read. */
export async function PATCH(req: NextRequest) {
  const email = await getRequestUserEmail(req);
  if (!email) return NextResponse.json({ success: false, error: 'লগইন করুন' }, { status: 401 });
  try {
    await connectDb();
    const body = await req.json().catch(() => ({}));
    const id = String(body.id || '');
    const filter: any = { recipientEmail: email, readAt: null };
    if (id) filter._id = id;
    const res = await Notification.updateMany(filter, { $set: { readAt: new Date() } });
    return NextResponse.json({ success: true, updated: res.modifiedCount || 0 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}

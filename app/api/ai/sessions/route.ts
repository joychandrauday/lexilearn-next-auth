import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import AIChatSession from '../../../../lib/models/AIChatSession';
import { getRequestUserEmail } from '../../../../lib/request-user';

export const dynamic = 'force-dynamic';

/**
 * GET /api/ai/sessions
 * - ?sessionId=... returns one full session for the authenticated user
 * - otherwise returns recent 20 session summaries
 */
export async function GET(req: NextRequest) {
  const email = await getRequestUserEmail(req);
  if (!email) {
    return NextResponse.json({ success: false, guest: true, sessions: [] }, { status: 401 });
  }

  await connectDb();
  const sessionId = req.nextUrl.searchParams.get('sessionId');

  if (sessionId) {
    const doc = await AIChatSession.findOne({ _id: sessionId, userEmail: email }).lean();
    if (!doc) {
      return NextResponse.json({ success: false, message: 'সেশন পাওয়া যায়নি' }, { status: 404 });
    }
    return NextResponse.json({ success: true, session: doc });
  }

  const sessions = await AIChatSession.find({ userEmail: email })
    .sort({ lastMessageAt: -1 })
    .limit(20)
    .select('title examFocus surface lastMessageAt messages')
    .lean();

  const summaries = (sessions as any[]).map((s) => ({
    _id: String(s._id),
    title: s.title,
    examFocus: s.examFocus,
    surface: s.surface,
    lastMessageAt: s.lastMessageAt,
    messageCount: Array.isArray(s.messages) ? s.messages.length : 0,
  }));

  return NextResponse.json({ success: true, sessions: summaries });
}

/**
 * DELETE /api/ai/sessions?sessionId=...
 * Deletes a single session or all sessions when sessionId=all.
 */
export async function DELETE(req: NextRequest) {
  const email = await getRequestUserEmail(req);
  if (!email) {
    return NextResponse.json({ success: false, message: 'লগইন আবশ্যক' }, { status: 401 });
  }

  await connectDb();
  const sessionId = req.nextUrl.searchParams.get('sessionId');

  if (!sessionId || sessionId === 'all') {
    await AIChatSession.deleteMany({ userEmail: email });
    return NextResponse.json({ success: true, deletedAll: true });
  }

  const res = await AIChatSession.deleteOne({ _id: sessionId, userEmail: email });
  return NextResponse.json({ success: true, deletedCount: res.deletedCount });
}

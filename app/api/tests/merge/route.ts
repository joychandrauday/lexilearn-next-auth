import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import TestAttempt from '../../../../lib/models/TestAttempt';
import { getRequestUserEmail } from '../../../../lib/request-user';

export const dynamic = 'force-dynamic';

/**
 * POST /api/tests/merge { guestId }
 * After login, guest attempts move into the user's account.
 * Identity comes from the session server-side.
 */
export async function POST(req: NextRequest) {
  try {
    const email = await getRequestUserEmail(req);
    if (!email) {
      return NextResponse.json({ success: false, error: 'লগইন করো আগে' }, { status: 401 });
    }
    const body = await req.json().catch(() => ({}));
    const guestId = String(body.guestId || '');
    if (!guestId) {
      return NextResponse.json({ success: false, error: 'guestId দরকার' }, { status: 400 });
    }
    await connectDb();
    const res = await TestAttempt.updateMany(
      { guestId, userEmail: null },
      { $set: { userEmail: email, guestId: null } }
    );
    return NextResponse.json({ success: true, merged: res.modifiedCount || 0 });
  } catch (err: any) {
    console.error('POST /api/tests/merge error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}

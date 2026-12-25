import { NextRequest, NextResponse } from 'next/server';
import { getRequestUserEmail } from '@/lib/request-user';
import { getExamCountdownsForUser } from '@/lib/exam-countdown';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const email = await getRequestUserEmail(req);
    if (!email) {
      return NextResponse.json({ success: true, guest: true });
    }
    const data = await getExamCountdownsForUser(email);
    return NextResponse.json({
      success: true,
      guest: false,
      ...data,
    });
  } catch (err: any) {
    console.error('GET /api/me/countdown error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Server error' },
      { status: 500 }
    );
  }
}

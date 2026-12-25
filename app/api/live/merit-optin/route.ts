import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDb } from '@/lib/db';
import LiveMock from '@/lib/models/LiveMock';
import UserProfile from '@/lib/models/UserProfile';
import { getRequestUserEmail } from '@/lib/request-user';
import { computeLiveMerit, findParticipantAttempt, resolveDeviceToken } from '@/lib/live-mock';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const email = await getRequestUserEmail(req);
    if (!email) {
      return NextResponse.json(
        { success: false, error: 'মেরিট লিস্টে নাম যুক্ত করতে আগে লগইন করুন' },
        { status: 401 }
      );
    }

    await connectDb();
    const body = await req.json().catch(() => ({}));
    const mockId = String(body.mockId || '').trim();
    const optIn = Boolean(body.optIn);

    if (!mongoose.isValidObjectId(mockId)) {
      return NextResponse.json({ success: false, error: 'অবৈধ পরীক্ষা আইডি' }, { status: 400 });
    }

    const mock = await LiveMock.findById(mockId).select('_id').lean();
    if (!mock) {
      return NextResponse.json({ success: false, error: 'পরীক্ষাটি পাওয়া যায়নি' }, { status: 404 });
    }

    const { token: deviceToken } = resolveDeviceToken(req);
    const attempt = await findParticipantAttempt(mock._id, email, deviceToken);
    if (!attempt || attempt.status !== 'submitted') {
      return NextResponse.json(
        { success: false, error: 'আগে পরীক্ষা সম্পন্ন করুন' },
        { status: 404 }
      );
    }

    let displayName = String(body.displayName || '').trim().slice(0, 40);
    if (optIn && !displayName) {
      const profile: any = await UserProfile.findOne({ email }).select('name').lean();
      displayName = (profile?.name || email.split('@')[0] || 'পরীক্ষার্থী').slice(0, 40);
    }

    attempt.meritOptIn = optIn;
    attempt.displayName = optIn ? displayName : '';
    await attempt.save();

    const merit = await computeLiveMerit(mock._id, String(attempt._id));
    return NextResponse.json({
      success: true,
      meritOptIn: attempt.meritOptIn,
      displayName: attempt.displayName,
      merit,
    });
  } catch (err: any) {
    console.error('POST /api/live/merit-optin error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}

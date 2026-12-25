import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDb } from '@/lib/db';
import LiveMock from '@/lib/models/LiveMock';
import LiveMockAttempt from '@/lib/models/LiveMockAttempt';
import { getRequestUserEmail } from '@/lib/request-user';
import {
  attachDeviceCookie,
  findParticipantAttempt,
  resolveDeviceToken,
} from '@/lib/live-mock';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    await connectDb();
    const body = await req.json().catch(() => ({}));
    const mockId = String(body.mockId || '').trim();
    if (!mongoose.isValidObjectId(mockId)) {
      return NextResponse.json({ success: false, error: 'অবৈধ পরীক্ষা আইডি' }, { status: 400 });
    }

    const mock = await LiveMock.findOne({ _id: mockId, status: 'published' }).lean();
    if (!mock) {
      return NextResponse.json({ success: false, error: 'পরীক্ষাটি পাওয়া যায়নি' }, { status: 404 });
    }

    const now = new Date();
    if (now >= new Date(mock.endsAt)) {
      return NextResponse.json(
        { success: false, code: 'ENDED', error: 'পরীক্ষার সময় ইতিমধ্যে শেষ হয়েছে' },
        { status: 410 }
      );
    }

    const email = await getRequestUserEmail(req);
    const { token: deviceToken, isNew: isNewDevice } = resolveDeviceToken(req);

    let attempt = await findParticipantAttempt(mock._id, email, deviceToken);
    if (!attempt) {
      try {
        attempt = await LiveMockAttempt.create({
          mockId: mock._id,
          userEmail: email || null,
          deviceToken,
          status: 'joined',
          joinedAt: now,
        });
      } catch (err: any) {
        if (err?.code === 11000) {
          attempt = await findParticipantAttempt(mock._id, email, deviceToken);
        } else {
          throw err;
        }
      }
    }

    const joinedCount = await LiveMockAttempt.countDocuments({ mockId: mock._id });
    const res = NextResponse.json({
      success: true,
      serverNow: now.toISOString(),
      startsAt: new Date(mock.startsAt).toISOString(),
      endsAt: new Date(mock.endsAt).toISOString(),
      attemptStatus: attempt?.status || 'joined',
      joinedCount,
    });
    return attachDeviceCookie(res, deviceToken, isNewDevice);
  } catch (err: any) {
    console.error('POST /api/live/join error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}

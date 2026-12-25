import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDb } from '@/lib/db';
import LiveMock from '@/lib/models/LiveMock';
import LiveMockReminder from '@/lib/models/LiveMockReminder';
import { getRequestUserEmail } from '@/lib/request-user';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    await connectDb();
    const body = await req.json().catch(() => ({}));
    const mockId = String(body.mockId || '').trim();
    const channel = ['in_app', 'email', 'telegram', 'all'].includes(body.channel)
      ? body.channel
      : 'all';

    if (!mongoose.isValidObjectId(mockId)) {
      return NextResponse.json({ success: false, error: 'অবৈধ পরীক্ষা আইডি' }, { status: 400 });
    }

    const sessionEmail = await getRequestUserEmail(req);
    const rawEmail = String(body.email || '').trim().toLowerCase();
    const targetEmail = sessionEmail || (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) ? rawEmail : '');

    if (!targetEmail) {
      return NextResponse.json(
        {
          success: false,
          requireAuth: true,
          error: 'রিমাইন্ডার পেতে লগইন করুন অথবা আপনার ইমেইল লিখুন',
        },
        { status: 401 }
      );
    }

    const mock = await LiveMock.findOne({ _id: mockId, status: 'published' }).lean();
    if (!mock) {
      return NextResponse.json({ success: false, error: 'পরীক্ষাটি পাওয়া যায়নি' }, { status: 404 });
    }

    if (new Date() >= new Date(mock.startsAt)) {
      return NextResponse.json(
        { success: false, error: 'পরীক্ষা ইতিমধ্যে শুরু হয়ে গেছে — এখনই অংশ নিতে পারেন' },
        { status: 400 }
      );
    }

    await LiveMockReminder.findOneAndUpdate(
      { mockId: mock._id, userEmail: targetEmail },
      { $set: { channel } },
      { upsert: true, new: true }
    );

    return NextResponse.json({
      success: true,
      reminded: true,
      message: 'পরীক্ষা শুরুর আগে আপনাকে রিমাইন্ডার পাঠানো হবে।',
    });
  } catch (err: any) {
    console.error('POST /api/live/remind error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}

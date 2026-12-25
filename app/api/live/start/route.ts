import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDb } from '@/lib/db';
import LiveMock from '@/lib/models/LiveMock';
import LiveMockAttempt from '@/lib/models/LiveMockAttempt';
import QuestionBankItem from '@/lib/models/QuestionBank';
import { getRequestUserEmail } from '@/lib/request-user';
import {
  attachDeviceCookie,
  findParticipantAttempt,
  formatLiveQuestionLabel,
  resolveDeviceToken,
} from '@/lib/live-mock';
import { seededShuffle } from '@/lib/prepare/test-generator';
import { getTopicLabelBn } from '@/lib/question-bank-taxonomy';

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
    const startsAt = new Date(mock.startsAt);
    const endsAt = new Date(mock.endsAt);

    if (now < startsAt) {
      return NextResponse.json(
        {
          success: false,
          code: 'NOT_STARTED',
          error: 'নির্ধারিত সময়ের আগে পরীক্ষা শুরু করা যাবে না',
          serverNow: now.toISOString(),
          startsAt: startsAt.toISOString(),
        },
        { status: 403 }
      );
    }

    if (now >= endsAt) {
      return NextResponse.json(
        {
          success: false,
          code: 'ENDED',
          error: 'পরীক্ষার সময় শেষ হয়েছে',
          serverNow: now.toISOString(),
          endsAt: endsAt.toISOString(),
        },
        { status: 410 }
      );
    }

    const email = await getRequestUserEmail(req);
    const { token: deviceToken, isNew: isNewDevice } = resolveDeviceToken(req);

    let attempt = await findParticipantAttempt(mock._id, email, deviceToken);
    if (attempt?.status === 'submitted') {
      const res = NextResponse.json(
        {
          success: false,
          code: 'ALREADY_SUBMITTED',
          error: 'প্রতি অ্যাকাউন্ট বা ডিভাইস থেকে একবারই এই লাইভ পরীক্ষা দেওয়া যায়',
        },
        { status: 409 }
      );
      return attachDeviceCookie(res, deviceToken, isNewDevice);
    }

    const isLateJoin = now.getTime() - startsAt.getTime() > 60_000;
    const shuffleSeed = `${String(mock._id)}:${email || deviceToken}`;
    const shuffledOrder = seededShuffle(mock.questionIds, shuffleSeed, (id) => id);

    if (!attempt) {
      try {
        attempt = await LiveMockAttempt.create({
          mockId: mock._id,
          userEmail: email || null,
          deviceToken,
          questionOrder: shuffledOrder,
          joinedAt: now,
          startedAt: now,
          status: 'in_progress',
          isLateJoin,
        });
      } catch (err: any) {
        if (err?.code === 11000) {
          attempt = await findParticipantAttempt(mock._id, email, deviceToken);
        } else {
          throw err;
        }
      }
    }

    if (!attempt) {
      return NextResponse.json({ success: false, error: 'অংশগ্রহণ শুরু করা যায়নি' }, { status: 500 });
    }

    if (attempt.status === 'submitted') {
      const res = NextResponse.json(
        {
          success: false,
          code: 'ALREADY_SUBMITTED',
          error: 'প্রতি অ্যাকাউন্ট বা ডিভাইস থেকে একবারই এই লাইভ পরীক্ষা দেওয়া যায়',
        },
        { status: 409 }
      );
      return attachDeviceCookie(res, deviceToken, isNewDevice);
    }

    if (attempt.status === 'joined' || !attempt.questionOrder?.length) {
      attempt.questionOrder = shuffledOrder;
      attempt.startedAt = attempt.startedAt || now;
      attempt.status = 'in_progress';
      attempt.isLateJoin = isLateJoin;
      await attempt.save();
    }

    const docs = (await QuestionBankItem.find({
      sourceId: { $in: attempt.questionOrder },
    })
      .select('sourceId question options subjectLabelBn topicCanonical topic topicLabelBn isPractice exam year sourceName verified')
      .lean()) as any[];

    const byId = new Map(docs.map((d) => [d.sourceId, d]));
    const questions = attempt.questionOrder
      .map((sourceId) => {
        const d = byId.get(sourceId);
        if (!d) return null;
        const label = formatLiveQuestionLabel(d);
        return {
          sourceId: d.sourceId,
          question: d.question,
          options: d.options,
          subjectLabelBn: d.subjectLabelBn || '',
          topicLabelBn: d.topicLabelBn || getTopicLabelBn(d.topicCanonical || d.topic),
          ...label,
        };
      })
      .filter(Boolean);

    const remainingSeconds = Math.max(0, Math.floor((endsAt.getTime() - now.getTime()) / 1000));

    const res = NextResponse.json({
      success: true,
      serverNow: now.toISOString(),
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      remainingSeconds,
      isLateJoin: attempt.isLateJoin,
      questions,
      savedAnswers: attempt.answers || [],
    });

    return attachDeviceCookie(res, deviceToken, isNewDevice);
  } catch (err: any) {
    console.error('POST /api/live/start error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}

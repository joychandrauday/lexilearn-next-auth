import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '@/lib/db';
import LiveMock from '@/lib/models/LiveMock';
import LiveMockAttempt from '@/lib/models/LiveMockAttempt';
import LiveMockReminder from '@/lib/models/LiveMockReminder';
import { getRequestUserEmail } from '@/lib/request-user';
import {
  attachDeviceCookie,
  buildLiveReview,
  computeLiveMerit,
  findParticipantAttempt,
  resolveDeviceToken,
  resolveTrackLabelBn,
} from '@/lib/live-mock';

export const dynamic = 'force-dynamic';

function serializeMock(m: any, joinedCount = 0) {
  return {
    id: String(m._id),
    slug: m.slug,
    title: m.title,
    examTrack: m.examTrack,
    trackLabelBn: resolveTrackLabelBn(m.examTrack),
    scheduledDate: m.scheduledDate,
    scheduledTime: m.scheduledTime,
    startsAt: new Date(m.startsAt).toISOString(),
    endsAt: new Date(m.endsAt).toISOString(),
    durationMinutes: m.durationMinutes,
    negativeMark: m.negativeMark,
    questionCount: Array.isArray(m.questionIds) ? m.questionIds.length : 20,
    status: m.status,
    joinedCount,
  };
}

export async function GET(req: NextRequest) {
  try {
    await connectDb();
    const now = new Date();
    const slug = (new URL(req.url).searchParams.get('slug') || '').trim();
    const email = await getRequestUserEmail(req);
    const { token: deviceToken, isNew: isNewDevice } = resolveDeviceToken(req);

    let featured: any = null;
    if (slug) {
      featured = await LiveMock.findOne({ slug, status: 'published' }).lean();
    } else {
      // Prioritize currently live or next upcoming mock, fallback to latest finished.
      featured = await LiveMock.findOne({ status: 'published', endsAt: { $gt: now } })
        .sort({ startsAt: 1 })
        .lean();
      if (!featured) {
        featured = await LiveMock.findOne({ status: 'published', endsAt: { $lte: now } })
          .sort({ startsAt: -1 })
          .lean();
      }
    }

    const [upcomingRaw, recentRaw] = await Promise.all([
      LiveMock.find({ status: 'published', endsAt: { $gt: now } })
        .sort({ startsAt: 1 })
        .limit(5)
        .lean(),
      LiveMock.find({ status: 'published', endsAt: { $lte: now } })
        .sort({ startsAt: -1 })
        .limit(5)
        .lean(),
    ]);

    let attemptPayload: any = null;
    let meritPayload: any = null;
    let reminded = false;
    let joinedCount = 0;

    if (featured) {
      joinedCount = await LiveMockAttempt.countDocuments({ mockId: featured._id });
      const attempt = await findParticipantAttempt(featured._id, email, deviceToken);

      if (email) {
        reminded = Boolean(
          await LiveMockReminder.exists({ mockId: featured._id, userEmail: email })
        );
      }

      if (attempt) {
        if (attempt.status === 'submitted') {
          const [review, merit] = await Promise.all([
            buildLiveReview(attempt.questionOrder, attempt.answers),
            computeLiveMerit(featured._id, String(attempt._id)),
          ]);
          attemptPayload = {
            id: String(attempt._id),
            status: 'submitted',
            correct: attempt.correct,
            wrong: attempt.wrong,
            blank: attempt.blank,
            netScore: attempt.netScore,
            timeSeconds: attempt.timeSeconds,
            isLateJoin: attempt.isLateJoin,
            meritOptIn: attempt.meritOptIn,
            displayName: attempt.displayName,
            submittedAt: attempt.submittedAt ? new Date(attempt.submittedAt).toISOString() : null,
            review,
          };
          meritPayload = merit;
        } else {
          attemptPayload = {
            id: String(attempt._id),
            status: attempt.status,
            startedAt: attempt.startedAt ? new Date(attempt.startedAt).toISOString() : null,
            isLateJoin: attempt.isLateJoin,
          };
        }
      }

      if (!meritPayload && now >= new Date(featured.endsAt)) {
        meritPayload = await computeLiveMerit(featured._id, attempt ? String(attempt._id) : null);
      }
    }

    const res = NextResponse.json({
      success: true,
      serverNow: now.toISOString(),
      isAuthenticated: Boolean(email),
      featured: featured ? serializeMock(featured, joinedCount) : null,
      upcoming: (upcomingRaw as any[]).map((m) => serializeMock(m)),
      recent: (recentRaw as any[]).map((m) => serializeMock(m)),
      attempt: attemptPayload,
      merit: meritPayload,
      reminded,
    });

    return attachDeviceCookie(res, deviceToken, isNewDevice);
  } catch (err: any) {
    console.error('GET /api/live error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}

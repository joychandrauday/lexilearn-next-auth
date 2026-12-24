import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '@/lib/db';
import Circular from '@/lib/models/Circular';
import UserProfile from '@/lib/models/UserProfile';
import Notification from '@/lib/models/Notification';
import { daysLeftFrom } from '@/lib/circulars';
import { toBnDigits } from '@/lib/bn-digits';

export const dynamic = 'force-dynamic';

/**
 * GET /api/cron/circular-alerts
 * Sends in-app deadline/exam alerts (3 days or 1 day left) to users who followed a circular.
 */
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get('authorization');
  const isVercelCron = req.headers.get('x-vercel-cron') === '1';
  const isAuthorized =
    isVercelCron || (Boolean(cronSecret) && authHeader === `Bearer ${cronSecret}`);

  if (!isAuthorized) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await connectDb();
    const circulars = await Circular.find({ status: { $in: ['open', 'exam'] } }).lean();
    let alertsSent = 0;

    for (const c of circulars as any[]) {
      const deadlineLeft = daysLeftFrom(c.deadline);
      const examLeft = daysLeftFrom(c.examDate);
      const urgentDays = [1, 3].includes(deadlineLeft ?? -1)
        ? deadlineLeft
        : [1, 3].includes(examLeft ?? -1)
          ? examLeft
          : null;

      if (urgentDays === null) continue;

      const cid = String(c._id);
      const followers = await UserProfile.find({
        followedCircularIds: cid,
        unsubscribedAt: null,
      })
        .select('email')
        .lean();

      const kind = deadlineLeft === urgentDays ? 'আবেদনের শেষ তারিখ' : 'পরীক্ষার তারিখ';
      const title = `${c.organisation}: ${kind} আর মাত্র ${toBnDigits(urgentDays)} দিন বাকি`;

      for (const f of followers as any[]) {
        const exists = await Notification.exists({
          recipientEmail: f.email,
          type: 'circular_deadline',
          'meta.circularId': cid,
          'meta.daysLeft': urgentDays,
        });
        if (exists) continue;

        await Notification.create({
          recipientEmail: f.email,
          type: 'circular_deadline',
          title,
          body: c.titleBn,
          link: '/circulars',
          meta: { circularId: cid, daysLeft: urgentDays },
        });
        alertsSent += 1;
      }
    }

    return NextResponse.json({ success: true, alertsSent });
  } catch (err: any) {
    console.error('GET /api/cron/circular-alerts error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Cron failed' }, { status: 500 });
  }
}

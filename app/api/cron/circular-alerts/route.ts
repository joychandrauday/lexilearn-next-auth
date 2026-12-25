import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '@/lib/db';
import Circular from '@/lib/models/Circular';
import UserProfile from '@/lib/models/UserProfile';
import Notification from '@/lib/models/Notification';
import { daysLeftFrom } from '@/lib/circulars';
import { toBnDigits } from '@/lib/bn-digits';
import { sendTelegramToChat } from '@/lib/telegram';
import { createUnsubscribeToken, getAppBaseUrl, sendSingleEmail } from '@/lib/email/mailer';

export const dynamic = 'force-dynamic';

const ALERT_DAYS = [7, 3, 1];

/**
 * GET /api/cron/circular-alerts
 * Sends deadline/exam alerts (7, 3, or 1 day left) to users who followed a circular
 * and have circularAlertsOptIn enabled.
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
    const baseUrl = getAppBaseUrl();
    let alertsSent = 0;

    for (const c of circulars as any[]) {
      const deadlineLeft = daysLeftFrom(c.deadline);
      const examLeft = daysLeftFrom(c.examDate);
      const urgentDays = ALERT_DAYS.includes(deadlineLeft ?? -1)
        ? deadlineLeft
        : ALERT_DAYS.includes(examLeft ?? -1)
          ? examLeft
          : null;

      if (urgentDays === null) continue;

      const cid = String(c._id);
      const followers = await UserProfile.find({
        followedCircularIds: cid,
        circularAlertsOptIn: { $ne: false },
        unsubscribedAt: null,
      })
        .select('email name reminderPreferences emailPreferences')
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
          link: `/circulars/${cid}`,
          meta: { circularId: cid, daysLeft: urgentDays },
        });

        const ch = f.reminderPreferences?.channels || {};
        if (ch.telegram && f.reminderPreferences?.telegramChatId) {
          await sendTelegramToChat(
            f.reminderPreferences.telegramChatId,
            `⏳ <b>${title}</b>\n${c.titleBn}\n${baseUrl}/circulars/${cid}`
          ).catch(() => {});
        }
        if (ch.email && f.emailPreferences?.studyReminders !== false) {
          const unsubToken = createUnsubscribeToken(f.email);
          const unsubUrl = `${baseUrl}/unsubscribe?token=${encodeURIComponent(unsubToken)}&email=${encodeURIComponent(f.email)}`;
          await sendSingleEmail({
            to: f.email,
            subject: `${title} — OwlPrep`,
            html: `
              <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:20px;color:#1a2e2a;">
                <h2 style="margin:0 0 10px;color:#0f766e;">${title}</h2>
                <p>${c.titleBn}</p>
                <p style="margin:18px 0;">
                  <a href="${baseUrl}/circulars/${cid}" style="background:#0f766e;color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none;font-weight:bold;">বিস্তারিত দেখুন →</a>
                </p>
                <p style="font-size:12px;color:#64748b;">অ্যালার্ট বন্ধ করতে <a href="${unsubUrl}">এখানে ক্লিক করুন</a>।</p>
              </div>
            `,
          }).catch(() => {});
        }

        alertsSent += 1;
      }
    }

    return NextResponse.json({ success: true, alertsSent });
  } catch (err: any) {
    console.error('GET /api/cron/circular-alerts error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Cron failed' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '@/lib/db';
import UserProfile from '@/lib/models/UserProfile';
import UserProgress from '@/lib/models/UserProgress';
import MistakeVault from '@/lib/models/MistakeVault';
import Notification from '@/lib/models/Notification';
import { todayDhaka } from '@/lib/date-dhaka';
import { sendTelegramToChat } from '@/lib/telegram';
import { createUnsubscribeToken, getAppBaseUrl, sendSingleEmail } from '@/lib/email/mailer';
import { toBnDigits } from '@/lib/bn-digits';

export const dynamic = 'force-dynamic';

/**
 * GET /api/cron/streak-reminder
 * Evening streak-at-risk reminder (opt-in only, deduplicated per Dhaka day).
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
    const todayStr = todayDhaka();
    const dayStart = new Date(`${todayStr}T00:00:00+06:00`);
    const baseUrl = getAppBaseUrl();

    const candidates = await UserProfile.find({
      'reminderPreferences.enabled': true,
      unsubscribedAt: null,
      emailBounced: { $ne: true },
      'reminderPreferences.lastStreakReminderDate': { $ne: todayStr },
    })
      .select('email name streakCount reminderPreferences emailPreferences lastActiveAt')
      .limit(200)
      .lean();

    const now = new Date();
    let sent = 0;
    for (const u of candidates as any[]) {
      const [progress, dueMistakes]: [any, number] = await Promise.all([
        UserProgress.findOne({ userEmail: u.email }).select('streak lastActiveDate').lean(),
        MistakeVault.countDocuments({
          userEmail: u.email,
          isResolved: false,
          $or: [
            { 'sm2.dueDate': { $lte: now } },
            { sm2: { $exists: false } },
            { 'sm2.dueDate': null },
          ],
        }),
      ]);

      const streak = Math.max(progress?.streak || 0, u.streakCount || 0);
      const streakAtRisk = streak >= 1 && progress?.lastActiveDate !== todayStr;
      if (!streakAtRisk && dueMistakes <= 0) continue;

      const ch = u.reminderPreferences?.channels || {};
      let delivered = false;
      const targetPath = dueMistakes > 0 && !streakAtRisk ? '/mistakes/review' : '/daily-10';
      const titleText =
        dueMistakes > 0
          ? `আজ ${toBnDigits(dueMistakes)}টি ভুলের রিভিশন বাকি আছে`
          : `আপনার ${toBnDigits(streak)} দিনের ধারা ধরে রাখুন`;
      const bodyParts = [
        streakAtRisk
          ? `আপনার ${toBnDigits(streak)} দিনের প্রস্তুতির ধারা ধরে রাখতে আজ মাত্র ৫ মিনিট অনুশীলন করুন।`
          : '',
        dueMistakes > 0
          ? `আজ আপনার ${toBnDigits(dueMistakes)}টি ভুলের রিভিশন নির্ধারিত রয়েছে।`
          : '',
      ].filter(Boolean);
      const bodyText = bodyParts.join(' ');

      if (ch.inApp) {
        await Notification.create({
          recipientEmail: u.email,
          type: dueMistakes > 0 ? 'mistake_due_reminder' : 'streak_at_risk',
          title: titleText,
          body: bodyText,
          link: targetPath,
        }).catch(() => {});
        delivered = true;
      }

      if (ch.telegram && u.reminderPreferences?.telegramChatId) {
        const tg = await sendTelegramToChat(
          u.reminderPreferences.telegramChatId,
          `🔥 <b>${titleText}</b>\n${bodyText}\n${baseUrl}${targetPath}`
        );
        if (tg.ok) delivered = true;
      }

      if (ch.email && u.emailPreferences?.studyReminders !== false) {
        const unsubToken = createUnsubscribeToken(u.email);
        const unsubUrl = `${baseUrl}/unsubscribe?token=${encodeURIComponent(unsubToken)}&email=${encodeURIComponent(u.email)}`;
        const mailRes = await sendSingleEmail({
          to: u.email,
          subject: `${titleText} — OwlPrep`,
          html: `
            <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:20px;color:#1a2e2a;">
              <h2 style="margin:0 0 12px;color:#0f766e;">${titleText}</h2>
              <p>আসসালামু আলাইকুম${u.name ? ` ${u.name}` : ''},</p>
              <p>${bodyText}</p>
              <p style="margin:20px 0;">
                <a href="${baseUrl}${targetPath}" style="background:#0f766e;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold;">এখনই শুরু করুন →</a>
              </p>
              <p style="font-size:12px;color:#64748b;">এই রিমাইন্ডার আর পেতে না চাইলে <a href="${unsubUrl}">এখানে ক্লিক করে আনসাবস্ক্রাইব করুন</a>।</p>
            </div>
          `,
        });
        if (!mailRes.error) delivered = true;
      }

      if (delivered) {
        sent += 1;
        await UserProfile.updateOne(
          { email: u.email },
          { $set: { 'reminderPreferences.lastStreakReminderDate': todayStr } }
        );
      }
    }

    return NextResponse.json({ success: true, checked: candidates.length, sent });
  } catch (err: any) {
    console.error('GET /api/cron/streak-reminder error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Cron failed' }, { status: 500 });
  }
}

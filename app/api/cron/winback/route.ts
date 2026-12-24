import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '@/lib/db';
import UserProfile from '@/lib/models/UserProfile';
import { getWeakestTopics } from '@/lib/prepare/queries';
import { getPrepareTopic, topicDisplayLabel } from '@/lib/prepare/taxonomy';
import { addDays, todayDhaka } from '@/lib/date-dhaka';
import { createUnsubscribeToken, getAppBaseUrl, sendSingleEmail } from '@/lib/email/mailer';
import { toBnDigits } from '@/lib/bn-digits';

export const dynamic = 'force-dynamic';

/**
 * GET /api/cron/winback
 * Day 3 and Day 7 win-back reminder with personal weak-topic 5Q link (opt-in only).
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
    const baseUrl = getAppBaseUrl();

    const d3Start = new Date(`${addDays(todayStr, -4)}T00:00:00+06:00`);
    const d3End = new Date(`${addDays(todayStr, -3)}T23:59:59+06:00`);
    const d7Start = new Date(`${addDays(todayStr, -8)}T00:00:00+06:00`);
    const d7End = new Date(`${addDays(todayStr, -7)}T23:59:59+06:00`);

    const [d3Users, d7Users] = await Promise.all([
      UserProfile.find({
        'reminderPreferences.enabled': true,
        unsubscribedAt: null,
        emailBounced: { $ne: true },
        'emailPreferences.studyReminders': { $ne: false },
        lastActiveAt: { $gte: d3Start, $lte: d3End },
        'reminderPreferences.lastWinbackDay3At': null,
      })
        .select('email name')
        .limit(100)
        .lean(),
      UserProfile.find({
        'reminderPreferences.enabled': true,
        unsubscribedAt: null,
        emailBounced: { $ne: true },
        'emailPreferences.studyReminders': { $ne: false },
        lastActiveAt: { $gte: d7Start, $lte: d7End },
        'reminderPreferences.lastWinbackDay7At': null,
      })
        .select('email name')
        .limit(100)
        .lean(),
    ]);

    let sent = 0;

    const sendWinback = async (u: any, day: 3 | 7) => {
      const weak = await getWeakestTopics(u.email, 1).catch(() => []);
      const weakLabel =
        weak.length > 0
          ? topicDisplayLabel(getPrepareTopic(weak[0].topicKey), weak[0].topicKey)
          : 'গুরুত্বপূর্ণ টপিক';
      const unsubToken = createUnsubscribeToken(u.email);
      const unsubUrl = `${baseUrl}/unsubscribe?token=${encodeURIComponent(unsubToken)}&email=${encodeURIComponent(u.email)}`;
      const quizUrl = `${baseUrl}/daily-10?mode=winback`;

      const res = await sendSingleEmail({
        to: u.email,
        subject: `${toBnDigits(day)} দিন পর ফিরে আসুন: ${weakLabel}-এর ৫টি প্রশ্ন আপনার জন্য — OwlPrep`,
        html: `
          <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:20px;color:#1a2e2a;">
            <h2 style="margin:0 0 12px;color:#0f766e;">আপনার দুর্বল টপিক: ${weakLabel}</h2>
            <p>আসসালামু আলাইকুম${u.name ? ` ${u.name}` : ''},</p>
            <p>গত ${toBnDigits(day)} দিন আপনাকে দেখা যায়নি। আপনার জন্য <b>${weakLabel}</b> থেকে ৫টি বাছাইকৃত প্রশ্ন প্রস্তুত রাখা হয়েছে — মাত্র ৩ মিনিটে সমাধান করে অনুশীলনে ফিরুন।</p>
            <p style="margin:20px 0;">
              <a href="${quizUrl}" style="background:#0f766e;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold;">৫টি প্রশ্ন সমাধান করুন →</a>
            </p>
            <p style="font-size:12px;color:#64748b;">এই রিমাইন্ডার বন্ধ করতে <a href="${unsubUrl}">এখানে ক্লিক করে আনসাবস্ক্রাইব করুন</a>।</p>
          </div>
        `,
      });

      if (!res.error) {
        sent += 1;
        const field =
          day === 3 ? 'reminderPreferences.lastWinbackDay3At' : 'reminderPreferences.lastWinbackDay7At';
        await UserProfile.updateOne({ email: u.email }, { $set: { [field]: new Date() } });
      }
    };

    for (const u of d3Users as any[]) await sendWinback(u, 3);
    for (const u of d7Users as any[]) await sendWinback(u, 7);

    return NextResponse.json({ success: true, sent });
  } catch (err: any) {
    console.error('GET /api/cron/winback error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Cron failed' }, { status: 500 });
  }
}

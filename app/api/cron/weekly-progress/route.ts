import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '@/lib/db';
import UserProfile from '@/lib/models/UserProfile';
import Attempt from '@/lib/models/Attempt';
import MistakeVault from '@/lib/models/MistakeVault';
import { addDays, dhakaWeekKey, todayDhaka } from '@/lib/date-dhaka';
import { createUnsubscribeToken, getAppBaseUrl, sendSingleEmail } from '@/lib/email/mailer';
import { toBnDigits } from '@/lib/bn-digits';

export const dynamic = 'force-dynamic';

/**
 * GET /api/cron/weekly-progress
 * Weekly progress email segmented by targetExam (opt-in only, deduped per week).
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
    const weekKey = dhakaWeekKey();
    const since7d = new Date(`${addDays(todayStr, -7)}T00:00:00+06:00`);
    const baseUrl = getAppBaseUrl();

    const users = await UserProfile.find({
      unsubscribedAt: null,
      emailBounced: { $ne: true },
      'emailPreferences.studyReminders': { $ne: false },
      'reminderPreferences.lastWeeklyDigestDate': { $ne: weekKey },
    })
      .select('email name targetExam streakCount')
      .limit(200)
      .lean();

    const now = new Date();
    let sent = 0;
    for (const u of users as any[]) {
      const [attempts, dueCount] = await Promise.all([
        Attempt.find({
          userEmail: u.email,
          answeredAt: { $gte: since7d },
        })
          .select('isCorrect topic')
          .lean(),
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

      const total = attempts.length;
      const correct = (attempts as any[]).filter((a) => a.isCorrect).length;
      const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
      const examLabel = u.targetExam || 'বিসিএস ও সরকারি চাকরি';

      const unsubToken = createUnsubscribeToken(u.email);
      const unsubUrl = `${baseUrl}/unsubscribe?token=${encodeURIComponent(unsubToken)}&email=${encodeURIComponent(u.email)}`;

      const mailRes = await sendSingleEmail({
        to: u.email,
        subject: `আপনার সাপ্তাহিক ${examLabel} অগ্রগতি রিপোর্ট — OwlPrep`,
        html: `
          <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:20px;color:#1a2e2a;">
            <h2 style="margin:0 0 12px;color:#0f766e;">সাপ্তাহিক প্রস্তুতি সারসংক্ষেপ (${examLabel})</h2>
            <p>আসসালামু আলাইকুম${u.name ? ` ${u.name}` : ''},</p>
            <p>গত ৭ দিনে আপনার প্রকৃত অনুশীলনের হিসাব:</p>
            <ul>
              <li>মোট সমাধানকৃত প্রশ্ন: <b>${toBnDigits(total)}টি</b></li>
              <li>সঠিকতার হার: <b>${toBnDigits(accuracy)}%</b></li>
              <li>বর্তমান দৈনিক ধারা: <b>${toBnDigits(u.streakCount || 0)} দিন</b></li>
              ${dueCount > 0 ? `<li>ভুলের রিভিশন বাকি: <b>${toBnDigits(dueCount)}টি</b> (<a href="${baseUrl}/mistakes/review">এখনই রিভিশন দিন</a>)</li>` : ''}
            </ul>
            <p style="margin:20px 0;">
              <a href="${baseUrl}/daily-10" style="background:#0f766e;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold;">আজকের ১০টি প্রশ্ন সমাধান করুন →</a>
            </p>
            <p style="font-size:12px;color:#64748b;">সাপ্তাহিক রিপোর্ট বন্ধ করতে <a href="${unsubUrl}">এখানে ক্লিক করে আনসাবস্ক্রাইব করুন</a>।</p>
          </div>
        `,
      });

      if (!mailRes.error) {
        sent += 1;
        await UserProfile.updateOne(
          { email: u.email },
          { $set: { 'reminderPreferences.lastWeeklyDigestDate': weekKey } }
        );
      }
    }

    return NextResponse.json({ success: true, weekKey, sent });
  } catch (err: any) {
    console.error('GET /api/cron/weekly-progress error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Cron failed' }, { status: 500 });
  }
}

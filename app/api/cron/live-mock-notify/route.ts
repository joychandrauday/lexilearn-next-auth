import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '@/lib/db';
import LiveMock from '@/lib/models/LiveMock';
import LiveMockReminder from '@/lib/models/LiveMockReminder';
import UserProfile from '@/lib/models/UserProfile';
import Notification from '@/lib/models/Notification';
import { sendTelegramToChat } from '@/lib/telegram';
import { getAppBaseUrl, sendSingleEmail } from '@/lib/email/mailer';
import { toBnDigits } from '@/lib/bn-digits';

export const dynamic = 'force-dynamic';

/**
 * GET /api/cron/live-mock-notify
 * Sends notifications to opted-in participants right before / at live mock start.
 */
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const adminKey = process.env.OWL_PREP_ADMIN_KEY;
  const authHeader = req.headers.get('authorization');
  const owlKey = req.headers.get('x-owlprep-key');
  const isVercelCron = req.headers.get('x-vercel-cron') === '1';

  const isAuthorized =
    isVercelCron ||
    (Boolean(cronSecret) && authHeader === `Bearer ${cronSecret}`) ||
    (Boolean(adminKey) && owlKey === adminKey);

  if (!isAuthorized) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await connectDb();
    const now = new Date();
    const windowEnd = new Date(now.getTime() + 15 * 60_000);
    const baseUrl = getAppBaseUrl();

    const mocks = (await LiveMock.find({
      status: 'published',
      reminderSentAt: null,
      startsAt: { $lte: windowEnd },
      endsAt: { $gt: now },
    }).lean()) as any[];

    let totalNotified = 0;

    for (const mock of mocks) {
      const reminders = (await LiveMockReminder.find({
        mockId: mock._id,
        sentAt: null,
      }).lean()) as any[];

      const liveUrl = `${baseUrl}/live?mock=${encodeURIComponent(mock.slug)}`;
      const started = now >= new Date(mock.startsAt);
      const title = started
        ? `লাইভ পরীক্ষা শুরু হয়েছে: ${mock.title}`
        : `শীঘ্রই শুরু হচ্ছে: ${mock.title}`;
      const bodyText = `${toBnDigits(mock.questionIds?.length || 20)}টি প্রশ্ন · ${toBnDigits(mock.durationMinutes)} মিনিট। এখনই অংশ নিন।`;

      for (const rem of reminders) {
        let delivered = false;
        const email = String(rem.userEmail || '').toLowerCase().trim();
        if (!email) continue;

        const profile: any = await UserProfile.findOne({ email })
          .select('name reminderPreferences emailPreferences unsubscribedAt')
          .lean();

        if (profile && (rem.channel === 'all' || rem.channel === 'in_app')) {
          await Notification.create({
            recipientEmail: email,
            type: 'live_mock_start',
            title,
            body: bodyText,
            link: `/live?mock=${encodeURIComponent(mock.slug)}`,
            meta: { mockId: String(mock._id), slug: mock.slug },
          }).catch(() => {});
          delivered = true;
        }

        const chatId = profile?.reminderPreferences?.telegramChatId;
        if (chatId && (rem.channel === 'all' || rem.channel === 'telegram')) {
          const tg = await sendTelegramToChat(
            chatId,
            `⏰ <b>${title}</b>\n${bodyText}\n<a href="${liveUrl}">এখনই পরীক্ষায় যোগ দিন →</a>`
          );
          if (tg.ok) delivered = true;
        }

        if (
          !profile?.unsubscribedAt &&
          profile?.emailPreferences?.studyReminders !== false &&
          (rem.channel === 'all' || rem.channel === 'email')
        ) {
          const mailRes = await sendSingleEmail({
            to: email,
            subject: `${title} — OwlPrep`,
            html: `
              <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:20px;color:#1a2e2a;">
                <h2 style="margin:0 0 10px;color:#0f766e;">${title}</h2>
                <p>আসসালামু আলাইকুম${profile?.name ? ` ${profile.name}` : ''},</p>
                <p>${bodyText}</p>
                <p style="margin:20px 0;">
                  <a href="${liveUrl}" style="background:#0f766e;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold;">পরীক্ষা শুরু করুন →</a>
                </p>
              </div>
            `,
          });
          if (!mailRes.error) delivered = true;
        }

        if (delivered) {
          totalNotified += 1;
          await LiveMockReminder.updateOne({ _id: rem._id }, { $set: { sentAt: new Date() } });
        }
      }

      await LiveMock.updateOne({ _id: mock._id }, { $set: { reminderSentAt: new Date() } });
    }

    return NextResponse.json({
      success: true,
      mocksProcessed: mocks.length,
      totalNotified,
    });
  } catch (err: any) {
    console.error('GET /api/cron/live-mock-notify error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Cron failed' }, { status: 500 });
  }
}

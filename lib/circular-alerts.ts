import { connectDb } from './db';
import Notification from './models/Notification';
import UserProfile from './models/UserProfile';
import { bnDate } from './circulars';
import { sendTelegramToChat } from './telegram';
import { createUnsubscribeToken, getAppBaseUrl, sendSingleEmail } from './email/mailer';

export type CircularAlertEventKind = 'deadline' | 'result' | 'admit' | 'exam';

export async function notifyCircularStatusUpdate(
  circular: any,
  eventKind: CircularAlertEventKind
): Promise<{ notified: number }> {
  await connectDb();
  const cid = String(circular._id);
  const followers = (await UserProfile.find({
    followedCircularIds: cid,
    circularAlertsOptIn: { $ne: false },
    unsubscribedAt: null,
  })
    .select('email name circularAlertChannels reminderPreferences emailPreferences')
    .lean()) as any[];

  if (followers.length === 0) return { notified: 0 };

  const baseUrl = getAppBaseUrl();
  const org = circular.organisation || circular.org || 'সার্কুলার';
  let title = '';
  let body = '';

  if (eventKind === 'result') {
    title = `${org}: ফলাফল প্রকাশিত হয়েছে`;
    body = `${circular.titleBn} — মূল সূত্রে ফলাফল যাচাই করুন।`;
  } else if (eventKind === 'admit') {
    title = `${org}: প্রবেশপত্র (Admit Card) প্রকাশিত হয়েছে`;
    body = `${circular.titleBn} — সময়মতো প্রবেশপত্র ডাউনলোড করে নিন।`;
  } else if (eventKind === 'exam') {
    const examDateText = circular.examDate ? ` (${bnDate(circular.examDate)})` : '';
    title = `${org}: পরীক্ষার তারিখ আপডেট হয়েছে${examDateText}`;
    body = `${circular.titleBn} — পরীক্ষার সর্বশেষ সময়সূচি দেখুন।`;
  } else {
    const dlText = circular.deadline ? ` (${bnDate(circular.deadline)})` : '';
    title = `${org}: আবেদনের সময়সূচি আপডেট${dlText}`;
    body = `${circular.titleBn} — আবেদনের শেষ তারিখ দেখে নিন।`;
  }

  let notified = 0;

  for (const f of followers) {
    const ch = f.circularAlertChannels || {};
    const remCh = f.reminderPreferences?.channels || {};
    const wantInApp = ch.inApp !== false; // default true when following
    const wantEmail = Boolean(ch.email || remCh.email) && f.emailPreferences?.studyReminders !== false;
    const wantTelegram = Boolean(ch.telegram || remCh.telegram) && Boolean(f.reminderPreferences?.telegramChatId);

    let sentAny = false;

    if (wantInApp) {
      await Notification.create({
        recipientEmail: f.email,
        type: `circular_${eventKind}`,
        title,
        body,
        link: `/circulars/${cid}`,
        meta: { circularId: cid, eventKind },
      }).catch(() => {});
      sentAny = true;
    }

    if (wantTelegram && f.reminderPreferences?.telegramChatId) {
      const tg = await sendTelegramToChat(
        f.reminderPreferences.telegramChatId,
        `📢 <b>${title}</b>\n${body}\n${baseUrl}/circulars/${cid}`
      );
      if (tg.ok) sentAny = true;
    }

    if (wantEmail) {
      const unsubToken = createUnsubscribeToken(f.email);
      const unsubUrl = `${baseUrl}/api/email/unsubscribe?token=${encodeURIComponent(unsubToken)}&email=${encodeURIComponent(f.email)}&kind=circulars`;
      const mailRes = await sendSingleEmail({
        to: f.email,
        subject: `${title} — OwlPrep`,
        html: `
          <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:20px;color:#1a2e2a;">
            <h2 style="margin:0 0 10px;color:#0f766e;">${title}</h2>
            <p>আসসালামু আলাইকুম${f.name ? ` ${f.name}` : ''},</p>
            <p>${body}</p>
            <p style="margin:20px 0;">
              <a href="${baseUrl}/circulars/${cid}" style="background:#0f766e;color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none;font-weight:bold;">বিস্তারিত দেখুন →</a>
            </p>
            <p style="font-size:12px;color:#64748b;">সার্কুলার অ্যালার্ট বন্ধ করতে <a href="${unsubUrl}">এখানে ক্লিক করে আনসাবস্ক্রাইব করুন</a>।</p>
          </div>
        `,
      });
      if (!mailRes.error) sentAny = true;
    }

    if (sentAny) notified += 1;
  }

  return { notified };
}

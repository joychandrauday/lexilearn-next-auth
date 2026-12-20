import { connectDb } from './db';
import UserProfile from './models/UserProfile';
import { renderBanglaEmail, sendEmail } from './email';
import type { MailResult } from './email';
import { isAdminEmail } from './config/admin';

/**
 * One-time welcome mail for a newly registered account.
 *
 * Idempotent via UserProfile.welcomeEmailSentAt: it is only set after the
 * provider accepted the mail. Called on first signup (credentials, OAuth or
 * mobile) and never for an existing account.
 */
export async function sendWelcomeEmail(input: {
  email: string;
  name?: string;
}): Promise<MailResult | null> {
  const email = String(input.email || '').toLowerCase().trim();
  if (!email) return null;

  try {
    await connectDb();
    const user: any = await UserProfile.findOne({ email })
      .select('name role welcomeEmailSentAt')
      .lean();
    if (!user) return null;
    if (user.welcomeEmailSentAt) return null;
    // Admins get their own operational mail, not the student welcome.
    if (String(user.role || '').toUpperCase() === 'ADMIN' || isAdminEmail(email)) return null;

    const name = String(input.name || user.name || email.split('@')[0]).trim();
    const html = renderBanglaEmail({
      heading: `OwlPrep-এ স্বাগতম, ${name}!`,
      greeting: 'আসসালামু আলাইকুম,',
      lines: [
        'আপনার অ্যাকাউন্ট তৈরি হয়েছে। এখন থেকে আপনার অগ্রগতি, স্ট্রিক, নোটবুক ও ভুলের খাতা আপনার অ্যাকাউন্টেই সংরক্ষিত থাকবে।',
        'শুরুর জন্য: দৈনিক ক্যাপসুল পড়ুন, প্রশ্নব্যাংক থেকে বিগত বছরের প্রশ্ন দিন, আর যেখানেই আটকে যান Owl AI-কে জিজ্ঞেস করুন।',
        'কোনো ফিচার দরকার হলে বা কোনো সমস্যা দেখলে ফিডব্যাক পেজ থেকে জানাতে পারেন — আমরা প্রতিটি অনুরোধ পড়ি।',
      ],
      ctaLabel: 'প্রস্তুতি শুরু করুন',
      ctaUrl: 'https://growwithowl.com/dashboard',
      note: 'সহায়তা দরকার হলে support@growwithowl.com-এ লিখুন।',
    });

    const mail = await sendEmail({
      to: email,
      subject: '[OwlPrep] স্বাগতম — আপনার অ্যাকাউন্ট তৈরি হয়েছে',
      html,
      template: 'welcome',
      relatedType: 'user',
      relatedId: email,
    });

    if (mail.status === 'sent') {
      await UserProfile.updateOne(
        { email, welcomeEmailSentAt: null },
        { $set: { welcomeEmailSentAt: new Date() } }
      );
    }
    return mail;
  } catch (err) {
    console.warn('Welcome email warning:', err);
    return null;
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '@/lib/db';
import UserProfile from '@/lib/models/UserProfile';
import { verifyUnsubscribeToken } from '@/lib/email/mailer';

export const runtime = 'nodejs';

function htmlPage(title: string, message: string, ok: boolean): NextResponse {
  const color = ok ? '#065f46' : '#991b1b';
  const html = `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${title} - PrepOwl</title>
</head>
<body style="margin:0;padding:40px 16px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:16px;padding:32px;border:1px solid #e2e8f0;text-align:center;">
    <h1 style="margin:0 0 12px 0;font-size:22px;color:${color};">${title}</h1>
    <p style="margin:0 0 24px 0;font-size:15px;line-height:1.6;color:#475569;">${message}</p>
    <a href="/" style="display:inline-block;padding:10px 20px;background:#0f766e;color:#fff;text-decoration:none;border-radius:10px;font-weight:600;font-size:14px;">
      PrepOwl-এ ফিরে যান
    </a>
  </div>
</body>
</html>`;
  return new NextResponse(html, {
    status: ok ? 200 : 400,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const email = (url.searchParams.get('email') || '').trim().toLowerCase();
  const token = (url.searchParams.get('token') || '').trim();

  const kind = (url.searchParams.get('kind') || '').trim();

  if (!email || !token || !verifyUnsubscribeToken(email, token)) {
    return htmlPage(
      'অবৈধ লিংক',
      'দুঃখিত, এই আনসাবস্ক্রাইব লিংকটি সঠিক নয় বা মেয়াদোত্তীর্ণ হয়েছে।',
      false
    );
  }

  try {
    await connectDb();
    const setPatch: Record<string, unknown> =
      kind === 'circulars'
        ? {
            circularAlertsOptIn: false,
            'circularAlertChannels.email': false,
          }
        : {
            unsubscribedAt: new Date(),
            circularAlertsOptIn: false,
            'circularAlertChannels.email': false,
            'emailPreferences.marketing': false,
            'emailPreferences.studyReminders': false,
          };

    await UserProfile.findOneAndUpdate({ email }, { $set: setPatch });

    return htmlPage(
      'সফলভাবে আনসাবস্ক্রাইব হয়েছে',
      kind === 'circulars'
        ? `${email} ঠিকানায় আর সার্কুলার অ্যালার্ট ইমেইল পাঠানো হবে না।`
        : `${email} ঠিকানায় আর মার্কেটিং বা রিমাইন্ডার ইমেইল পাঠানো হবে না। তবে জরুরি অ্যাকাউন্ট সংক্রান্ত ইমেইল চালু থাকবে।`,
      true
    );
  } catch (err) {
    console.error('Unsubscribe error:', err);
    return htmlPage('সার্ভার ত্রুটি', 'কিছুক্ষণ পর আবার চেষ্টা করুন।', false);
  }
}

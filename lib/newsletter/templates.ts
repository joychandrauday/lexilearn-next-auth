export interface NewsletterTemplate {
  key: string;
  label: string;
  subject: string;
  preheader: string;
  htmlBody: string;
}

export const NEWSLETTER_TEMPLATES: NewsletterTemplate[] = [
  {
    key: 'weekly_digest',
    label: 'সাপ্তাহিক ডাইজেস্ট',
    subject: 'এই সপ্তাহে OwlPrep-এ নতুন যা যা যোগ হলো',
    preheader: 'নতুন নোট, প্রশ্ন ও সার্কুলার আপডেট',
    htmlBody: `<h2 style="margin:0 0 12px;color:#0f172a;font-size:19px">এই সপ্তাহের সারসংক্ষেপ</h2>
<p style="margin:0 0 12px;line-height:1.8;color:#334155">আসসালামু আলাইকুম,</p>
<p style="margin:0 0 12px;line-height:1.8;color:#334155">এই সপ্তাহে নতুন নোট, যাচাই করা প্রশ্ন আর সার্কুলার আপডেট যোগ হয়েছে। নিচের লিংকে ক্লিক করে দেখে নিন।</p>
<p style="margin:18px 0"><a href="https://growwithowl.com/prepare" style="display:inline-block;background:#0F766E;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:12px">প্রস্তুতি দেখুন</a></p>`,
  },
  {
    key: 'exam_alert',
    label: 'পরীক্ষার অ্যালার্ট',
    subject: 'গুরুত্বপূর্ণ সার্কুলার ও শেষ তারিখ',
    preheader: 'আবেদনের শেষ তারিখ মিস করবেন না',
    htmlBody: `<h2 style="margin:0 0 12px;color:#0f172a;font-size:19px">সার্কুলার আপডেট</h2>
<p style="margin:0 0 12px;line-height:1.8;color:#334155">নতুন যাচাই করা সার্কুলার যোগ হয়েছে। আবেদনের শেষ তারিখ ও পরীক্ষার তারিখ এক নজরে দেখে নিন।</p>
<p style="margin:18px 0"><a href="https://growwithowl.com/circulars" style="display:inline-block;background:#0F766E;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:12px">সার্কুলার দেখুন</a></p>`,
  },
  {
    key: 'feature_roundup',
    label: 'ফিচার রাউন্ডআপ',
    subject: 'আপনার মতামতেই নতুন ফিচার',
    preheader: 'ফিডব্যাক থেকে যা যা বদলাল',
    htmlBody: `<h2 style="margin:0 0 12px;color:#0f172a;font-size:19px">আপনার মতামতেই বদলাচ্ছে OwlPrep</h2>
<p style="margin:0 0 12px;line-height:1.8;color:#334155">শিক্ষার্থীদের অনুরোধ থেকে এই সপ্তাহে কিছু নতুন ফিচার যোগ হয়েছে।</p>
<p style="margin:0 0 12px;line-height:1.8;color:#334155">আপনারও কিছু দরকার? সাইটের ফিডব্যাক পেজ থেকে জানান।</p>
<p style="margin:18px 0"><a href="https://growwithowl.com/feedback" style="display:inline-block;background:#0F766E;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:12px">ফিডব্যাক পাঠান</a></p>`,
  },
];

/**
 * Full newsletter HTML for one recipient. The admin-authored body is inserted
 * as-is (trusted admin input), while every dynamic value is escaped.
 */
export function renderCampaignHtml(opts: {
  subject: string;
  preheader?: string;
  bodyHtml: string;
  unsubscribeToken: string;
}): string {
  const unsub = `https://growwithowl.com/unsubscribe?token=${encodeURIComponent(opts.unsubscribeToken)}`;
  const preheader = opts.preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(opts.preheader)}</div>`
    : '';
  return `<!doctype html>
<html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(opts.subject)}</title></head>
<body style="margin:0;padding:24px 12px;background:#FBF7EF;font-family:'Hind Siliguri','Noto Sans Bengali',Arial,sans-serif">
${preheader}
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto">
<tr><td style="background:#0F766E;border-radius:18px 18px 0 0;padding:22px 24px">
<p style="margin:0;color:#fff;font-size:20px;font-weight:800">OwlPrep</p>
<p style="margin:4px 0 0;color:#CCFBF1;font-size:12px">Grow With Owl · growwithowl.com</p>
</td></tr>
<tr><td style="background:#fff;padding:26px 24px;border-left:1px solid #E7DFD0;border-right:1px solid #E7DFD0">
${opts.bodyHtml}
</td></tr>
<tr><td style="background:#fff;border:1px solid #E7DFD0;border-top:0;border-radius:0 0 18px 18px;padding:16px 24px">
<p style="margin:0;color:#94a3b8;font-size:11px;line-height:1.7">এই নিউজলেটার OwlPrep থেকে পাঠানো হয়েছে।</p>
<p style="margin:4px 0 0;color:#94a3b8;font-size:11px">পেতে না চাইলে <a href="${unsub}" style="color:#0F766E">আনসাবস্ক্রাইব করুন</a>।</p>
</td></tr>
</table>
</body></html>`;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

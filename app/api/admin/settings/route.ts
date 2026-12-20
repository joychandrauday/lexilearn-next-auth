import { NextRequest } from 'next/server';
import { connectDb } from '@/lib/db';
import AdminSetting from '@/lib/models/AdminSetting';
import { apiError, apiOk, authorizeAdmin, parseJsonWithLimit, recordAuditLog } from '@/lib/admin/api-guard';
import { adminAllowlist } from '@/lib/config/admin';
import { getEnvStatuses } from '@/lib/admin/env-status';

export const runtime = 'nodejs';

const DEFAULTS: Record<string, string> = {
  seo_default_title: 'OwlPrep — বিসিএস, ব্যাংক ও সরকারি চাকরি প্রস্তুতি',
  seo_default_description: 'বিসিএস ও ব্যাংক পরীক্ষার প্রস্তুতি — যাচাই করা বিগত প্রশ্ন, ছোট রিভিশন কার্ড আর Owl AI।',
  seo_keywords: 'OwlPrep, BCS preparation, Bank job preparation, বিসিএস প্রস্তুতি',
  site_url: 'https://growwithowl.com',
  support_email: 'support@growwithowl.com',
};

const ALLOWED = new Set(Object.keys(DEFAULTS));

const INTEGRATIONS = [
  'MONGODB_URI',
  'AUTH_SECRET',
  'NEXTAUTH_SECRET',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'RESEND_API_KEY',
  'MAIL_FROM',
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASS',
  'SMTP_FROM',
  'IMAP_HOST',
  'IMAP_PORT',
  'IMAP_USER',
  'IMAP_PASS',
  'OWL_PREP_ADMIN_KEY',
  'OWL_PREP_MUSE_KEY',
  'OWL_PREP_READ_KEY',
  'NEXT_PUBLIC_GA_MEASUREMENT_ID',
  'TELEGRAM_BOT_TOKEN',
  'TELEGRAM_CHAT_ID',
  'GEMINI_API_KEY',
  'GROQ_API_KEY',
];

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  return `${local.slice(0, 1)}***@${domain}`;
}

/** GET /api/admin/settings - DB settings + env presence (never values). */
export async function GET(req: NextRequest) {
  const auth = await authorizeAdmin(req, 'read');
  if ('response' in auth) return auth.response;

  await connectDb();
  const docs = await AdminSetting.find({ key: { $in: [...ALLOWED] } }).lean();
  const settings: Record<string, string> = { ...DEFAULTS };
  for (const doc of docs as any[]) settings[doc.key] = doc.value;

  return apiOk({
    settings,
    integrations: INTEGRATIONS.map((name) => ({ name, configured: Boolean(process.env[name]) })),
    envReport: getEnvStatuses(),
    admins: adminAllowlist().map(maskEmail),
    roles: [
      { role: 'ADMIN', permissions: ['সব অ্যাডমিন পেজ', 'ইউজার রোল বদল', 'নোটিফিকেশন/নিউজলেটার পাঠানো', 'সেটিংস ও অডিট লগ'] },
      { role: 'STUDENT', permissions: ['পড়া ও অনুশীলন', 'নিজের ফিডব্যাক/নোটিফিকেশন', 'নিজের অগ্রগতি ও নোটবুক'] },
    ],
    mail: {
      resend: Boolean(process.env.RESEND_API_KEY),
      smtp: Boolean(process.env.SMTP_HOST),
      imap: Boolean(process.env.IMAP_HOST && (process.env.IMAP_PASS || process.env.SMTP_PASS)),
      from: Boolean(process.env.MAIL_FROM || process.env.SMTP_FROM),
    },
  });
}

/** PUT /api/admin/settings - update SEO/support defaults (admin scope). */
export async function PUT(req: NextRequest) {
  const startedAt = Date.now();
  const auth = await authorizeAdmin(req, 'admin');
  if ('response' in auth) return auth.response;

  const parsed = await parseJsonWithLimit(req, 64 * 1024);
  if ('response' in parsed) return parsed.response;
  const body = parsed.body as Record<string, any>;
  const incoming = body?.settings;
  if (!incoming || typeof incoming !== 'object') return apiError('settings object is required', 400);

  const updates: Array<{ key: string; value: string }> = [];
  for (const [key, raw] of Object.entries(incoming)) {
    if (!ALLOWED.has(key)) return apiError(`Unknown setting: ${key}`, 400);
    const value = String(raw ?? '').trim();
    if (value.length > 2000) return apiError(`${key} is too long`, 400);
    updates.push({ key, value });
  }
  if (!updates.length) return apiError('No settings to update', 400);

  await connectDb();
  for (const u of updates) {
    await AdminSetting.findOneAndUpdate(
      { key: u.key },
      { $set: { value: u.value, updatedAt: new Date() } },
      { upsert: true }
    );
  }

  await recordAuditLog({
    ctx: auth.ctx,
    method: 'PUT',
    endpoint: '/api/admin/settings',
    payloadHash: parsed.payloadHash,
    dryRun: false,
    statusCode: 200,
    ok: true,
    responseSnapshot: { keys: updates.map((u) => u.key) },
    startedAt,
  });

  return apiOk({ updated: updates.map((u) => u.key) });
}

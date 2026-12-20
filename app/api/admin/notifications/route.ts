import { NextRequest } from 'next/server';
import { connectDb } from '@/lib/db';
import UserProfile from '@/lib/models/UserProfile';
import SubscriberLead from '@/lib/models/SubscriberLead';
import NewsletterSubscriber from '@/lib/models/NewsletterSubscriber';
import Notification from '@/lib/models/Notification';
import EmailLog from '@/lib/models/EmailLog';
import {
  apiError,
  apiOk,
  authorizeAdmin,
  parseJsonWithLimit,
  recordAuditLog,
} from '@/lib/admin/api-guard';
import { MESSAGE_TEMPLATES } from '@/lib/admin/message-templates';
import { renderBanglaEmail, sendEmail } from '@/lib/email';

export const runtime = 'nodejs';

const MAX_APP = 2000;
const MAX_EMAIL = 200;

function validEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function resolveRecipients(mode: string, email: string, segment: string) {
  const app = new Set<string>();
  const mail = new Set<string>();

  if (mode === 'single') {
    const clean = email.toLowerCase().trim();
    if (!validEmail(clean)) throw new Error('সঠিক ইমেইল দিন');
    mail.add(clean);
    if (await UserProfile.exists({ email: clean })) app.add(clean);
    return { app: [...app], mail: [...mail] };
  }

  const userFilter: Record<string, any> = {};
  const leadFilter: Record<string, any> = {};
  const subFilter: Record<string, any> = { status: 'active' };
  if (mode === 'segment') {
    if (!segment) throw new Error('সেগমেন্ট বাছাই করুন');
    userFilter.targetExam = new RegExp(segment, 'i');
    leadFilter.targetExam = new RegExp(segment, 'i');
    subFilter.segments = segment;
  }

  const [userEmails, leadEmails, subEmails] = await Promise.all([
    UserProfile.distinct('email', userFilter),
    SubscriberLead.distinct('email', leadFilter),
    NewsletterSubscriber.distinct('email', subFilter),
  ]);

  for (const e of userEmails as string[]) {
    const clean = String(e || '').toLowerCase().trim();
    if (validEmail(clean)) {
      app.add(clean);
      mail.add(clean);
    }
  }
  for (const e of [...(leadEmails as string[]), ...(subEmails as string[])]) {
    const clean = String(e || '').toLowerCase().trim();
    if (validEmail(clean)) mail.add(clean);
  }

  return { app: [...app], mail: [...mail] };
}

/** GET /api/admin/notifications - recent in-app + email history, templates. */
export async function GET(req: NextRequest) {
  const auth = await authorizeAdmin(req, 'read');
  if ('response' in auth) return auth.response;

  await connectDb();
  const [recent, recentEmails, unreadTotal, total] = await Promise.all([
    Notification.find({}).sort({ createdAt: -1 }).limit(30).lean(),
    EmailLog.find({}).sort({ createdAt: -1 }).limit(30).lean(),
    Notification.countDocuments({ readAt: null }),
    Notification.countDocuments({}),
  ]);

  return apiOk({
    recent,
    recentEmails,
    counts: { total, unreadTotal },
    templates: MESSAGE_TEMPLATES,
  });
}

/** POST /api/admin/notifications - send single / segment / broadcast. */
export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  const auth = await authorizeAdmin(req, 'admin');
  if ('response' in auth) return auth.response;

  const parsed = await parseJsonWithLimit(req, 64 * 1024);
  if ('response' in parsed) return parsed.response;
  const body = parsed.body as Record<string, any>;

  const mode = String(body.mode || 'single');
  if (!['single', 'segment', 'broadcast'].includes(mode)) return apiError('Invalid mode', 400);

  const title = String(body.title || '').trim().slice(0, 200);
  const text = String(body.body || '').trim().slice(0, 2000);
  const link = String(body.link || '').trim().slice(0, 500);
  if (!title) return apiError('শিরোনাম দিন', 400);

  const sendMail = Boolean(body.sendEmail);
  const emailSubject = String(body.emailSubject || title).trim().slice(0, 200);

  try {
    await connectDb();
    const recipients = await resolveRecipients(mode, String(body.email || ''), String(body.segment || ''));

    const appRecipients = recipients.app.slice(0, MAX_APP);
    let inApp = 0;
    if (appRecipients.length) {
      const docs = appRecipients.map((email) => ({
        recipientEmail: email,
        type: 'admin_broadcast',
        title,
        body: text,
        link,
        meta: { mode, segment: body.segment || '', sentBy: auth.ctx.actor },
      }));
      const created = await Notification.insertMany(docs, { ordered: false }).catch((err) => {
        console.warn('Notification insert warning:', err?.message);
        return [];
      });
      inApp = Array.isArray(created) ? created.length : 0;
    }

    const emailStats = { sent: 0, skipped: 0, queued: 0, failed: 0 };
    if (sendMail) {
      const html = renderBanglaEmail({
        heading: title,
        lines: [text, link ? `লিংক: https://growwithowl.com${link.startsWith('/') ? link : `/${link}`}` : ''],
        ctaLabel: link ? 'OwlPrep-এ দেখুন' : undefined,
        ctaUrl: link ? `https://growwithowl.com${link.startsWith('/') ? link : `/${link}`}` : undefined,
      });
      const mailRecipients = recipients.mail.slice(0, MAX_EMAIL);
      for (let i = 0; i < mailRecipients.length; i += 10) {
        const batch = mailRecipients.slice(i, i + 10);
        const results = await Promise.all(
          batch.map((to) =>
            sendEmail({
              to,
              subject: emailSubject,
              html,
              template: 'admin_broadcast',
              relatedType: 'broadcast',
              relatedId: `${mode}:${Date.now()}`,
            })
          )
        );
        for (const r of results) emailStats[r.status] += 1;
      }
    }

    const snapshot = {
      mode,
      appRecipients: appRecipients.length,
      mailRecipients: sendMail ? Math.min(recipients.mail.length, MAX_EMAIL) : 0,
      inApp,
      emailStats,
    };

    await recordAuditLog({
      ctx: auth.ctx,
      method: 'POST',
      endpoint: '/api/admin/notifications',
      payloadHash: parsed.payloadHash,
      dryRun: false,
      statusCode: 200,
      ok: true,
      responseSnapshot: snapshot,
      startedAt,
    });

    return apiOk(snapshot);
  } catch (err: any) {
    return apiError(err?.message || 'Server error', 400);
  }
}

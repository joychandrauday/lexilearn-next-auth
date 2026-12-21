import { createHmac, timingSafeEqual } from 'crypto';
import { Resend } from 'resend';
import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

let resendClient: Resend | null = null;

function getResendClient(): Resend {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error('RESEND_API_KEY is not configured');
  }
  if (!resendClient) {
    resendClient = new Resend(apiKey);
  }
  return resendClient;
}

export function getFromAddress(): string {
  return (
    process.env.RESEND_FROM_EMAIL ||
    process.env.MAIL_FROM ||
    process.env.SMTP_FROM ||
    'PrepOwl <onboarding@resend.dev>'
  );
}

function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
  );
}

let smtpTransport: Transporter | null = null;
function getSmtpTransport(): Transporter {
  if (!smtpTransport) {
    const port = Number(process.env.SMTP_PORT || 465);
    const secure = process.env.SMTP_SECURE
      ? process.env.SMTP_SECURE === 'true'
      : port === 465;
    smtpTransport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return smtpTransport;
}

async function sendViaSmtp(params: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}): Promise<{ id?: string; error?: string }> {
  try {
    const info = await getSmtpTransport().sendMail({
      from: process.env.SMTP_FROM || process.env.MAIL_FROM || getFromAddress(),
      to: params.to,
      subject: params.subject,
      html: params.html,
      ...(params.replyTo ? { replyTo: params.replyTo } : {}),
    });
    return { id: info.messageId };
  } catch (err: any) {
    return { error: err?.message || 'SMTP send failed' };
  }
}

export function getAppBaseUrl(): string {
  return (
    process.env.NEXTAUTH_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    'https://growwithowl.com'
  ).replace(/\/$/, '');
}

function getUnsubscribeSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    process.env.RESEND_API_KEY ||
    'prepowl-email-secret'
  );
}

export function createUnsubscribeToken(email: string): string {
  const clean = email.trim().toLowerCase();
  return createHmac('sha256', getUnsubscribeSecret()).update(clean).digest('hex');
}

export function verifyUnsubscribeToken(email: string, token: string): boolean {
  if (!email || !token) return false;
  const expected = createUnsubscribeToken(email);
  const a = Buffer.from(expected);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function buildUnsubscribeUrl(email: string): string {
  const base = getAppBaseUrl();
  const clean = email.trim().toLowerCase();
  const token = createUnsubscribeToken(clean);
  return `${base}/api/email/unsubscribe?email=${encodeURIComponent(clean)}&token=${encodeURIComponent(token)}`;
}

export function interpolateTemplate(
  content: string,
  vars: { name?: string; email?: string; targetExam?: string }
): string {
  const fallbackName = vars.name?.trim() || (vars.email ? vars.email.split('@')[0] : 'শিক্ষার্থী');
  const fallbackExam = vars.targetExam?.trim() || 'BCS ও সরকারি চাকরি';
  return content
    .replace(/\{\{\s*name\s*\}\}/gi, fallbackName)
    .replace(/\{\{\s*email\s*\}\}/gi, vars.email || '')
    .replace(/\{\{\s*targetExam\s*\}\}/gi, fallbackExam);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Converts plain text with newlines into simple HTML paragraphs if the admin
 * didn't write HTML tags, while passing through rich HTML untouched.
 */
export function normalizeBodyToHtml(rawBody: string): string {
  const trimmed = rawBody.trim();
  if (/<[a-z][\s\S]*>/i.test(trimmed)) {
    return trimmed;
  }
  return trimmed
    .split(/\n{2,}/)
    .map((para) => `<p style="margin:0 0 14px 0;line-height:1.65;">${escapeHtml(para).replace(/\n/g, '<br/>')}</p>`)
    .join('');
}

export function renderEmailHtml(opts: {
  subject: string;
  bodyHtml: string;
  emailType: 'direct' | 'transactional' | 'announcement' | 'newsletter';
  unsubscribeUrl?: string;
}): string {
  const baseUrl = getAppBaseUrl();
  const isMarketing = opts.emailType === 'newsletter' || opts.emailType === 'announcement';
  const normalizedBody = normalizeBodyToHtml(opts.bodyHtml);

  const footerUnsubscribe =
    isMarketing && opts.unsubscribeUrl
      ? `<p style="margin:8px 0 0 0;font-size:12px;color:#64748b;">
           এই ধরনের ইমেইল আর পেতে না চাইলে
           <a href="${opts.unsubscribeUrl}" style="color:#0f766e;text-decoration:underline;">আনসাবস্ক্রাইব করুন</a>।
         </p>`
      : '';

  return `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(opts.subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background:linear-gradient(135deg,#065f46,#0f766e);padding:20px 28px;">
              <a href="${baseUrl}" style="text-decoration:none;color:#ffffff;font-size:20px;font-weight:700;letter-spacing:-0.3px;">
                PrepOwl
              </a>
              <span style="display:inline-block;margin-left:8px;font-size:12px;color:#a7f3d0;">
                BCS &amp; Govt Job Prep
              </span>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;font-size:15px;line-height:1.65;color:#1e293b;">
              ${normalizedBody}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px;background-color:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;">
              <p style="margin:0;font-size:12px;color:#64748b;">
                &copy; ${new Date().getFullYear()} PrepOwl &middot;
                <a href="${baseUrl}" style="color:#0f766e;text-decoration:none;">growwithowl.com</a>
              </p>
              ${footerUnsubscribe}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export interface BatchRecipient {
  email: string;
  name?: string;
  targetExam?: string;
}

export interface BatchSendResult {
  email: string;
  status: 'sent' | 'failed';
  messageId?: string;
  error?: string;
}

export async function sendSingleEmail(params: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}): Promise<{ id?: string; error?: string }> {
  if (process.env.RESEND_API_KEY) {
    const resend = getResendClient();
    const { data, error } = await resend.emails.send({
      from: getFromAddress(),
      to: [params.to],
      subject: params.subject,
      html: params.html,
      ...(params.replyTo ? { replyTo: params.replyTo } : {}),
    });

    if (!error) {
      return { id: data?.id };
    }
    if (!isSmtpConfigured()) {
      return { error: error.message || 'Failed to send email' };
    }
    console.warn('Resend failed, falling back to SMTP:', error.message);
  }

  if (isSmtpConfigured()) {
    return sendViaSmtp(params);
  }

  return { error: 'No working email provider configured' };
}

/**
 * Sends personalized emails in chunks of up to 100 via Resend Batch API,
 * falling back to SMTP if Resend fails (e.g. unverified domain) and SMTP is configured.
 */
export async function sendPersonalizedBatch(params: {
  recipients: BatchRecipient[];
  subjectTemplate: string;
  bodyTemplate: string;
  emailType: 'direct' | 'transactional' | 'announcement' | 'newsletter';
  replyTo?: string;
}): Promise<BatchSendResult[]> {
  const from = getFromAddress();
  const results: BatchSendResult[] = [];
  const CHUNK_SIZE = 100;

  for (let i = 0; i < params.recipients.length; i += CHUNK_SIZE) {
    const chunk = params.recipients.slice(i, i + CHUNK_SIZE);
    const renderedChunk = chunk.map((r) => {
      const subject = interpolateTemplate(params.subjectTemplate, r);
      const bodyHtml = interpolateTemplate(params.bodyTemplate, r);
      const unsubscribeUrl = buildUnsubscribeUrl(r.email);
      const html = renderEmailHtml({
        subject,
        bodyHtml,
        emailType: params.emailType,
        unsubscribeUrl,
      });
      return { r, subject, html };
    });

    let useSmtpFallback = !process.env.RESEND_API_KEY;

    if (!useSmtpFallback) {
      try {
        const resend = getResendClient();
        const payload = renderedChunk.map(({ r, subject, html }) => ({
          from,
          to: [r.email],
          subject,
          html,
          ...(params.replyTo ? { replyTo: params.replyTo } : {}),
        }));

        const { data, error } = await resend.batch.send(payload);
        if (error) {
          if (isSmtpConfigured()) {
            console.warn('Resend batch failed, falling back to SMTP:', error.message);
            useSmtpFallback = true;
          } else {
            for (const r of chunk) {
              results.push({ email: r.email, status: 'failed', error: error.message || 'Batch send error' });
            }
            continue;
          }
        } else {
          const items = data?.data || [];
          chunk.forEach((r, idx) => {
            const item = items[idx];
            if (item?.id) {
              results.push({ email: r.email, status: 'sent', messageId: item.id });
            } else {
              results.push({ email: r.email, status: 'failed', error: 'No message ID returned' });
            }
          });
          continue;
        }
      } catch (err: any) {
        if (isSmtpConfigured()) {
          useSmtpFallback = true;
        } else {
          for (const r of chunk) {
            results.push({ email: r.email, status: 'failed', error: err?.message || 'Batch exception' });
          }
          continue;
        }
      }
    }

    if (useSmtpFallback && isSmtpConfigured()) {
      for (const { r, subject, html } of renderedChunk) {
        const smtpRes = await sendViaSmtp({
          to: r.email,
          subject,
          html,
          replyTo: params.replyTo,
        });
        if (smtpRes.id) {
          results.push({ email: r.email, status: 'sent', messageId: smtpRes.id });
        } else {
          results.push({ email: r.email, status: 'failed', error: smtpRes.error || 'SMTP send failed' });
        }
      }
    }
  }

  return results;
}

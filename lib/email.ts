import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { connectDb } from './db';
import EmailLog from './models/EmailLog';

declare global {
  // eslint-disable-next-line no-var
  var __owlSmtpTransport: Transporter | undefined;
}

export interface MailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
  template?: string;
  relatedType?: string;
  relatedId?: string;
}

export interface MailResult {
  status: 'sent' | 'queued' | 'failed' | 'skipped';
  provider: string;
  providerMessageId?: string;
  error?: string;
}

/**
 * Mail provider is adapter-based.
 *
 * - Resend via HTTPS when RESEND_API_KEY is set.
 * - SMTP via nodemailer when SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS
 *   are all set (port 465 = implicit TLS, otherwise STARTTLS).
 *
 * When nothing is configured every attempt is still written to `email_log`
 * with status "skipped" - mail is never faked as sent.
 *
 * Required env names when nothing is configured:
 *   RESEND_API_KEY, MAIL_FROM
 *   (or SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM)
 */
export function mailProviderInfo() {
  const hasResend = Boolean(process.env.RESEND_API_KEY);
  const smtpFields = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS'] as const;
  const smtpPresent = smtpFields.filter((k) => Boolean(process.env[k]));
  const smtpConfigured = smtpPresent.length === smtpFields.length;
  const smtpPartial = smtpPresent.length > 0;

  return {
    configured: hasResend || smtpConfigured,
    transport: hasResend ? 'resend' : smtpConfigured ? 'smtp' : smtpPartial ? 'smtp-incomplete' : 'none',
    needs: hasResend || smtpConfigured ? [] : smtpPartial ? smtpFields.filter((k) => !process.env[k]) : ['RESEND_API_KEY', 'MAIL_FROM'],
    smtpNeeds: [],
  };
}

function getSmtpTransport(): Transporter {
  if (global.__owlSmtpTransport) return global.__owlSmtpTransport;
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE === 'true'
    : port === 465;
  global.__owlSmtpTransport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  return global.__owlSmtpTransport;
}

/** Strip credentials from provider errors before they reach the DB/UI. */
function safeMailError(err: unknown): string {
  let message = String((err as any)?.message || err || 'Unknown mail error');
  const pass = process.env.SMTP_PASS;
  if (pass) message = message.split(pass).join('[redacted]');
  return message.slice(0, 500);
}

async function logEmail(params: {
  to: string;
  subject: string;
  template: string;
  result: MailResult;
  relatedType: string;
  relatedId: string;
}) {
  try {
    await connectDb();
    await EmailLog.create({
      to: params.to,
      subject: params.subject,
      template: params.template,
      status: params.result.status,
      provider: params.result.provider,
      providerMessageId: params.result.providerMessageId || '',
      error: params.result.error || '',
      relatedType: params.relatedType,
      relatedId: params.relatedId,
    });
  } catch (err) {
    console.warn('EmailLog write warning:', err);
  }
}

export async function sendEmail(input: MailInput): Promise<MailResult> {
  const to = String(input.to || '').trim().toLowerCase();
  const template = input.template || 'generic';
  const relatedType = input.relatedType || '';
  const relatedId = String(input.relatedId || '');

  if (!to || !to.includes('@')) {
    const result: MailResult = { status: 'skipped', provider: 'none', error: 'INVALID_RECIPIENT' };
    await logEmail({ to: to || '(none)', subject: input.subject, template, result, relatedType, relatedId });
    return result;
  }

  const info = mailProviderInfo();
  let result: MailResult;

  if (info.transport === 'resend') {
    const from = process.env.MAIL_FROM || 'OwlPrep <noreply@growwithowl.com>';
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [to],
          subject: input.subject,
          html: input.html,
          text: input.text || undefined,
        }),
      });
      const json: any = await res.json().catch(() => null);
      if (res.ok) {
        result = { status: 'sent', provider: 'resend', providerMessageId: json?.id || '' };
      } else {
        result = {
          status: 'failed',
          provider: 'resend',
          error: String(json?.message || `HTTP ${res.status}`).slice(0, 500),
        };
      }
    } catch (err: any) {
      result = { status: 'failed', provider: 'resend', error: String(err?.message || err).slice(0, 500) };
    }
  } else if (info.transport === 'smtp') {
    try {
      const from =
        process.env.SMTP_FROM ||
        process.env.MAIL_FROM ||
        `OwlPrep <${process.env.SMTP_USER}>`;
      const sent = await getSmtpTransport().sendMail({
        from,
        to,
        subject: input.subject,
        html: input.html,
        text: input.text || undefined,
      });
      result = { status: 'sent', provider: 'smtp', providerMessageId: sent.messageId || '' };
    } catch (err) {
      result = { status: 'failed', provider: 'smtp', error: safeMailError(err) };
    }
  } else {
    result = { status: 'skipped', provider: 'none', error: 'NO_MAIL_PROVIDER' };
  }

  await logEmail({ to, subject: input.subject, template, result, relatedType, relatedId });
  return result;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Bangla transactional email. Minimal teal/gold/cream, Hind Siliguri. */
export function renderBanglaEmail(opts: {
  heading: string;
  greeting?: string;
  lines: string[];
  ctaLabel?: string;
  ctaUrl?: string;
  note?: string;
}): string {
  const lines = opts.lines
    .filter(Boolean)
    .map((l) => `<p style="margin:0 0 12px;line-height:1.8;color:#334155;font-size:15px">${escapeHtml(l)}</p>`)
    .join('');
  const cta =
    opts.ctaLabel && opts.ctaUrl
      ? `<p style="margin:20px 0 4px"><a href="${escapeHtml(opts.ctaUrl)}" style="display:inline-block;background:#0F766E;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:12px;font-size:14px">${escapeHtml(
          opts.ctaLabel
        )}</a></p>`
      : '';
  const note = opts.note
    ? `<p style="margin:18px 0 0;color:#94a3b8;font-size:12px;line-height:1.7">${escapeHtml(opts.note)}</p>`
    : '';

  return `<!doctype html>
<html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(opts.heading)}</title></head>
<body style="margin:0;padding:24px 12px;background:#FBF7EF;font-family:'Hind Siliguri','Noto Sans Bengali',Arial,sans-serif">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto">
    <tr><td style="background:#0F766E;border-radius:18px 18px 0 0;padding:22px 24px">
      <p style="margin:0;color:#ffffff;font-size:20px;font-weight:800">OwlPrep</p>
      <p style="margin:4px 0 0;color:#CCFBF1;font-size:12px">Grow With Owl · growwithowl.com</p>
    </td></tr>
    <tr><td style="background:#ffffff;padding:26px 24px;border-left:1px solid #E7DFD0;border-right:1px solid #E7DFD0">
      <h1 style="margin:0 0 14px;color:#0f172a;font-size:19px;line-height:1.5">${escapeHtml(opts.heading)}</h1>
      ${opts.greeting ? `<p style="margin:0 0 12px;line-height:1.8;color:#334155;font-size:15px">${escapeHtml(opts.greeting)}</p>` : ''}
      ${lines}
      ${cta}
      ${note}
    </td></tr>
    <tr><td style="background:#ffffff;border:1px solid #E7DFD0;border-top:0;border-radius:0 0 18px 18px;padding:16px 24px">
      <p style="margin:0;color:#94a3b8;font-size:11px;line-height:1.7">এই মেইলটি OwlPrep থেকে পাঠানো হয়েছে। উত্তর দিতে হলে support@growwithowl.com-এ লিখুন।</p>
    </td></tr>
  </table>
</body></html>`;
}

import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import { connectDb } from './db';
import AdminSetting from './models/AdminSetting';
import InboundEmail from './models/InboundEmail';
import NewsletterSubscriber from './models/NewsletterSubscriber';
import FeedbackRequest from './models/FeedbackRequest';
import { renderBanglaEmail, sendEmail } from './email';

const LAST_UID_KEY = 'imap_last_uid';

export function mailAccountPassword(): string {
  return process.env.IMAP_PASS || process.env.SMTP_PASS || '';
}

/** IMAP config. IMAP_PASS falls back to SMTP_PASS (same mailbox account). */
export function imapProviderInfo() {
  const host = process.env.IMAP_HOST || '';
  const port = process.env.IMAP_PORT || '993';
  const user = process.env.IMAP_USER || '';
  const pass = mailAccountPassword();
  const missing: string[] = [];
  if (!host) missing.push('IMAP_HOST');
  if (!port) missing.push('IMAP_PORT');
  if (!user) missing.push('IMAP_USER');
  if (!pass) missing.push('IMAP_PASS (or SMTP_PASS)');
  return {
    configured: missing.length === 0,
    host,
    port: Number(port),
    secure: process.env.IMAP_SECURE !== 'false',
    user,
    needs: missing,
  };
}

export function isBounceEmail(fromEmail: string, subject: string): boolean {
  return (
    /mailer-daemon|postmaster/i.test(fromEmail) ||
    /delivery status notification|undeliverable|delivery failure|returned mail|failure notice/i.test(subject)
  );
}

/** Conservative: only an explicit unsubscribe subject or first line counts. */
export function looksLikeUnsubscribe(subject: string, text: string): boolean {
  if (/^\s*unsubscribe\b/i.test(subject)) return true;
  const firstLine = String(text || '').trim().split(/\r?\n/)[0] || '';
  return /^\s*unsubscribe\b/i.test(firstLine);
}

export function isSupportSubject(subject: string): boolean {
  return /feedback|support|bug|feature|problem|issue|help|অভিযোগ|সমস্যা|পরামর্শ|ফিচার|সহায়তা/i.test(
    subject || ''
  );
}

/** Turn an inbound email into a feedback ticket (idempotent). */
export async function convertToFeedback(doc: any, by: string) {
  if (doc.feedbackId) return doc.feedbackId;
  const feedback = await FeedbackRequest.create({
    requesterEmail: doc.fromEmail || 'unknown@example.com',
    requesterName: doc.fromName || '',
    type: 'other',
    title: `[ইমেইল] ${String(doc.subject || 'বিষয়হীন মেইল').slice(0, 150)}`,
    description: String(doc.text || '(মেইলে কোনো টেক্সট ছিল না)').slice(0, 4000),
    exam: '',
    track: 'inbound-email',
    status: 'new',
    priority: 'normal',
    statusHistory: [
      {
        status: 'new',
        note: `ইমেইল থেকে তৈরি (${by})`,
        by,
        at: new Date(),
      },
    ],
  });
  doc.feedbackId = feedback._id;
  doc.status = 'feedback';
  doc.processedAt = new Date();
  await doc.save();
  return feedback._id;
}

async function processInbound(doc: any) {
  if (doc.processedAt) return doc.status;

  if (isBounceEmail(doc.fromEmail, doc.subject)) {
    doc.status = 'bounced';
    doc.processedAt = new Date();
    await doc.save();
    return doc.status;
  }

  if (looksLikeUnsubscribe(doc.subject, doc.text)) {
    await NewsletterSubscriber.updateOne(
      { email: doc.fromEmail },
      { $set: { status: 'unsubscribed', unsubscribedAt: new Date() } }
    ).catch(() => {});
    doc.status = 'unsubscribed';
    doc.processedAt = new Date();
    await doc.save();
    return doc.status;
  }

  const ownAddress = String(process.env.SMTP_USER || process.env.IMAP_USER || '').toLowerCase();
  if (
    !doc.fromEmail ||
    doc.fromEmail === ownAddress ||
    /^(no-?reply|do-?not-?reply|mailer-daemon|postmaster)@/i.test(doc.fromEmail)
  ) {
    doc.status = 'archived';
    doc.processedAt = new Date();
    await doc.save();
    return doc.status;
  }

  if (isSupportSubject(doc.subject)) {
    await convertToFeedback(doc, 'imap-auto');
    return 'feedback';
  }

  doc.status = 'new';
  doc.processedAt = new Date();
  await doc.save();
  return doc.status;
}

export interface SyncResult {
  ok: boolean;
  fetched: number;
  inserted: number;
  skipped: number;
  statuses: Record<string, number>;
  lastUid: number;
  errors: string[];
  needs?: string[];
}

/**
 * Fetch new messages from INBOX by UID (never marks them read or deletes
 * them), store them, and process unsubscribe/bounce/support mail.
 */
export async function syncInbox(opts: { limit?: number } = {}): Promise<SyncResult> {
  const info = imapProviderInfo();
  if (!info.configured) {
    return {
      ok: false,
      fetched: 0,
      inserted: 0,
      skipped: 0,
      statuses: {},
      lastUid: 0,
      errors: [],
      needs: info.needs,
    };
  }

  await connectDb();
  const limit = Math.min(50, Math.max(1, opts.limit || 20));
  const setting = await AdminSetting.findOne({ key: LAST_UID_KEY }).lean();
  const lastUid = Number((setting as any)?.value || 0) || 0;

  const client = new ImapFlow({
    host: info.host,
    port: info.port,
    secure: info.secure,
    auth: { user: info.user, pass: mailAccountPassword() },
    logger: false,
  });

  const fetchedMessages: Array<{ uid: number; source: Buffer }> = [];
  let maxUid = lastUid;

  await client.connect();
  try {
    const lock = await client.getMailboxLock('INBOX');
    try {
      if (!client.mailbox) throw new Error('INBOX খোলা যায়নি');
      const uidNext = Number((client.mailbox as any).uidNext || 1);
      const start = Math.max(lastUid + 1, uidNext - limit);
      const range = `${start}:*`;
      for await (const msg of client.fetch(
        range,
        { uid: true, source: true, envelope: true, internalDate: true },
        { uid: true }
      )) {
        if (!msg.source) continue;
        fetchedMessages.push({ uid: Number(msg.uid), source: msg.source as Buffer });
        maxUid = Math.max(maxUid, Number(msg.uid));
      }
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => {});
  }

  const statuses: Record<string, number> = {};
  const errors: string[] = [];
  let inserted = 0;
  let skipped = 0;

  for (const { uid, source } of fetchedMessages) {
    try {
      const parsed = await simpleParser(source);
      const from = parsed.from?.value?.[0];
      const messageId =
        parsed.messageId ||
        `imap:${info.user}:${uid}:${parsed.date ? new Date(parsed.date).toISOString() : 'nodate'}`;

      const existing = await InboundEmail.findOne({ messageId }).select('_id').lean();
      if (existing) {
        skipped += 1;
        continue;
      }

      const attachmentNames = (parsed.attachments || [])
        .map((a) => a.filename || '')
        .filter(Boolean)
        .slice(0, 20);

      const doc = await InboundEmail.create({
        messageId,
        uid,
        mailbox: 'INBOX',
        fromEmail: String(from?.address || '').toLowerCase(),
        fromName: String(from?.name || ''),
        to: Array.isArray(parsed.to) ? parsed.to.map((t) => t.text).join(', ') : String(parsed.to || ''),
        subject: String(parsed.subject || '').slice(0, 300),
        text: String(parsed.text || '').slice(0, 50000),
        date: parsed.date || null,
        hasAttachments: attachmentNames.length > 0,
        attachmentNames,
      });
      inserted += 1;
      const status = await processInbound(doc);
      statuses[status] = (statuses[status] || 0) + 1;
    } catch (err: any) {
      errors.push(String(err?.message || err).slice(0, 200));
    }
  }

  if (maxUid > lastUid) {
    await AdminSetting.findOneAndUpdate(
      { key: LAST_UID_KEY },
      { $set: { value: String(maxUid), updatedAt: new Date() } },
      { upsert: true }
    );
  }

  return {
    ok: true,
    fetched: fetchedMessages.length,
    inserted,
    skipped,
    statuses,
    lastUid: maxUid,
    errors,
  };
}

/** Admin reply through the configured SMTP transport. */
export async function replyToInbound(id: string, body: string, by: string) {
  await connectDb();
  const doc: any = await InboundEmail.findById(id);
  if (!doc) throw new Error('মেইলটি পাওয়া যায়নি');
  if (!doc.fromEmail) throw new Error('প্রেরকের ইমেইল নেই');

  const text = String(body || '').trim();
  if (text.length < 2) throw new Error('উত্তর লিখুন');

  const html = renderBanglaEmail({
    heading: `Re: ${doc.subject || 'আপনার মেইল'}`,
    greeting: 'আসসালামু আলাইকুম,',
    lines: [text],
    note: 'OwlPrep সাপোর্ট টিম · Grow With Owl',
  });
  const mail = await sendEmail({
    to: doc.fromEmail,
    subject: `Re: ${doc.subject || 'আপনার মেইল'}`,
    html,
    text,
    template: 'support_reply',
    relatedType: 'inbound_email',
    relatedId: String(doc._id),
  });

  doc.replies.push({
    body: text,
    by,
    at: new Date(),
    emailStatus: mail.status,
    emailError: mail.error || '',
  });
  if (doc.status === 'new') doc.status = 'read';
  await doc.save();
  return { mail, item: doc };
}

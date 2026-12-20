import { sendEmail, renderBanglaEmail, MailResult } from './email';
import Notification from './models/Notification';
import type { IFeedbackRequest } from './models/FeedbackRequest';

export const FEEDBACK_STATUS_LABEL_BN: Record<string, string> = {
  new: 'নতুন',
  reviewing: 'পর্যালোচনায়',
  planned: 'পরিকল্পিত',
  'in-progress': 'কাজ চলছে',
  done: 'সম্পন্ন',
  rejected: 'গ্রহণ করা হয়নি',
};

export const FEEDBACK_TYPE_LABEL_BN: Record<string, string> = {
  feature: 'ফিচার অনুরোধ',
  resource: 'রিসোর্স অনুরোধ',
  bug: 'বাগ রিপোর্ট',
  other: 'অন্যান্য',
};

export async function createInAppNotification(params: {
  recipientEmail: string;
  type: string;
  title: string;
  body?: string;
  link?: string;
  meta?: Record<string, unknown>;
}) {
  return Notification.create({
    recipientEmail: params.recipientEmail.toLowerCase().trim(),
    type: params.type,
    title: params.title,
    body: params.body || '',
    link: params.link || '',
    meta: params.meta || null,
  });
}

/**
 * Notify the requester in-app and by email when an admin changes a feedback
 * request. Email delivery is logged even when no provider is configured.
 */
export async function notifyFeedbackStatus(
  feedback: IFeedbackRequest,
  opts: { customMessage?: string; changedBy?: string } = {}
): Promise<{ email: MailResult }> {
  const statusLabel = FEEDBACK_STATUS_LABEL_BN[feedback.status] || feedback.status;
  const typeLabel = FEEDBACK_TYPE_LABEL_BN[feedback.type] || feedback.type;
  const link = `/feedback?request=${String(feedback._id)}`;

  const custom = String(opts.customMessage || feedback.adminReply || '').trim();
  const release = String(feedback.releaseUrl || '').trim();
  const releaseNote = String(feedback.releaseNote || '').trim();

  const bodyLines = [
    `আপনার ${typeLabel} "${feedback.title}" এর স্ট্যাটাস এখন: ${statusLabel}।`,
    custom ? `অ্যাডমিনের বার্তা: ${custom}` : '',
    release ? `রিলিজ লিংক: ${release}` : '',
    releaseNote ? `নোট: ${releaseNote}` : '',
  ].filter(Boolean);

  await createInAppNotification({
    recipientEmail: feedback.requesterEmail,
    type: 'feedback_status',
    title: `ফিডব্যাক আপডেট: ${statusLabel}`,
    body: bodyLines.join(' '),
    link,
    meta: { feedbackId: String(feedback._id), status: feedback.status },
  });

  const html = renderBanglaEmail({
    heading: `আপনার ${typeLabel}-এর আপডেট`,
    greeting: 'আসসালামু আলাইকুম,',
    lines: bodyLines,
    ctaLabel: 'ফিডব্যাক দেখুন',
    ctaUrl: `https://growwithowl.com${link}`,
    note: 'এই মেইলটি আপনার OwlPrep ফিডব্যাক অনুরোধের স্ট্যাটাস বদলানোর কারণে পাঠানো হয়েছে।',
  });

  const email = await sendEmail({
    to: feedback.requesterEmail,
    subject: `[OwlPrep] ${typeLabel} আপডেট: ${statusLabel}`,
    html,
    template: 'feedback_status',
    relatedType: 'feedback',
    relatedId: String(feedback._id),
  });

  return { email };
}

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { connectDb } from '@/lib/db';
import EmailCampaign from '@/lib/models/EmailCampaign';
import EmailDeliveryLog from '@/lib/models/EmailDeliveryLog';
import { apiError, apiOk, zodErrorResponse } from '@/lib/admin/api-guard';
import { authorizeAdminEmailApi } from '@/lib/email/admin-auth';
import { resolveEmailAudience } from '@/lib/email/audience';
import { sendPersonalizedBatch } from '@/lib/email/mailer';

export const runtime = 'nodejs';
export const maxDuration = 60;

const SendEmailSchema = z.object({
  type: z.enum(['direct', 'transactional', 'announcement', 'newsletter']),
  subject: z.string().trim().min(1, 'Subject is required').max(200),
  bodyHtml: z.string().trim().min(1, 'Email body is required'),
  replyTo: z.string().email().optional().or(z.literal('')),
  audience: z.object({
    mode: z.enum([
      'single',
      'registered_filtered',
      'registered_all',
      'leads_and_registered',
      'leads_only',
    ]),
    targetExam: z.string().optional(),
    preparationStage: z.string().optional(),
    district: z.string().optional(),
    inactiveDays: z.number().int().min(0).optional(),
    selectedEmails: z.array(z.string()).optional(),
  }),
});

export async function POST(req: NextRequest) {
  const authRes = await authorizeAdminEmailApi(req, 'admin');
  if ('response' in authRes) return authRes.response;

  try {
    const body = await req.json();
    const parsed = SendEmailSchema.safeParse(body);
    if (!parsed.success) return zodErrorResponse(parsed.error);

    await connectDb();

    const { type, subject, bodyHtml, replyTo, audience } = parsed.data;
    const recipients = await resolveEmailAudience({
      mode: audience.mode,
      emailType: type,
      targetExam: audience.targetExam,
      preparationStage: audience.preparationStage,
      district: audience.district,
      inactiveDays: audience.inactiveDays,
      selectedEmails: audience.selectedEmails,
    });

    if (recipients.length === 0) {
      return apiError('No eligible recipients matched your selection (or all matched users unsubscribed/bounced).', 400);
    }

    const campaign = await EmailCampaign.create({
      type,
      subject,
      bodyHtml,
      replyTo: replyTo || '',
      audience,
      status: 'sending',
      stats: {
        totalTargeted: recipients.length,
        sentCount: 0,
        failedCount: 0,
        skippedCount: 0,
      },
      createdBy: authRes.ctx.actor,
      sentAt: new Date(),
    });

    const results = await sendPersonalizedBatch({
      recipients,
      subjectTemplate: subject,
      bodyTemplate: bodyHtml,
      emailType: type,
      replyTo: replyTo || undefined,
    });

    const sentCount = results.filter((r) => r.status === 'sent').length;
    const failedCount = results.filter((r) => r.status === 'failed').length;
    const status =
      failedCount === 0 ? 'sent' : sentCount === 0 ? 'failed' : 'partial';

    const recipientNameByEmail = new Map(recipients.map((r) => [r.email, r.name]));
    if (results.length > 0) {
      await EmailDeliveryLog.insertMany(
        results.map((r) => ({
          campaignId: campaign._id,
          recipientEmail: r.email,
          recipientName: recipientNameByEmail.get(r.email) || '',
          status: r.status,
          providerMessageId: r.messageId || '',
          error: r.error || '',
          sentAt: new Date(),
        }))
      );
    }

    campaign.status = status;
    campaign.stats = {
      totalTargeted: recipients.length,
      sentCount,
      failedCount,
      skippedCount: 0,
    };
    await campaign.save();

    return apiOk({
      campaignId: campaign._id.toString(),
      status,
      stats: campaign.stats,
      firstError: results.find((r) => r.status === 'failed')?.error || null,
    });
  } catch (error: any) {
    console.error('POST /api/admin/emails/send error:', error);
    return apiError(error?.message || 'Failed to send email campaign', 500);
  }
}

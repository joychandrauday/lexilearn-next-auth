import { NextRequest } from 'next/server';
import { z } from 'zod';
import { apiError, apiOk, zodErrorResponse } from '@/lib/admin/api-guard';
import { authorizeAdminEmailApi } from '@/lib/email/admin-auth';
import {
  buildUnsubscribeUrl,
  interpolateTemplate,
  renderEmailHtml,
  sendSingleEmail,
} from '@/lib/email/mailer';

export const runtime = 'nodejs';

const TestEmailSchema = z.object({
  to: z.string().email().optional(),
  subject: z.string().trim().min(1, 'Subject is required'),
  bodyHtml: z.string().trim().min(1, 'Email body is required'),
  emailType: z.enum(['direct', 'transactional', 'announcement', 'newsletter']).default('announcement'),
  replyTo: z.string().email().optional().or(z.literal('')),
});

export async function POST(req: NextRequest) {
  const authRes = await authorizeAdminEmailApi(req, 'admin');
  if ('response' in authRes) return authRes.response;

  try {
    const body = await req.json();
    const parsed = TestEmailSchema.safeParse(body);
    if (!parsed.success) return zodErrorResponse(parsed.error);

    const targetEmail =
      parsed.data.to ||
      (authRes.ctx.actor.includes('@') ? authRes.ctx.actor : process.env.ADMIN_EMAIL || '');

    if (!targetEmail || !targetEmail.includes('@')) {
      return apiError('Please provide a valid test recipient email', 400);
    }

    const vars = {
      name: 'Admin Test User',
      email: targetEmail,
      targetExam: 'বিসিএস প্রিলিমিনারি (BCS)',
    };

    const subject = `[TEST] ${interpolateTemplate(parsed.data.subject, vars)}`;
    const bodyHtml = interpolateTemplate(parsed.data.bodyHtml, vars);
    const html = renderEmailHtml({
      subject,
      bodyHtml,
      emailType: parsed.data.emailType,
      unsubscribeUrl: buildUnsubscribeUrl(targetEmail),
    });

    const result = await sendSingleEmail({
      to: targetEmail,
      subject,
      html,
      replyTo: parsed.data.replyTo || undefined,
    });

    if (result.error) {
      return apiError(result.error, 502);
    }

    return apiOk({
      sentTo: targetEmail,
      messageId: result.id || null,
    });
  } catch (error: any) {
    console.error('POST /api/admin/emails/test error:', error);
    return apiError(error?.message || 'Failed to send test email', 500);
  }
}

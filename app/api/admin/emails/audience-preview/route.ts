import { NextRequest } from 'next/server';
import { z } from 'zod';
import { connectDb } from '@/lib/db';
import { apiError, apiOk, zodErrorResponse } from '@/lib/admin/api-guard';
import { authorizeAdminEmailApi } from '@/lib/email/admin-auth';
import { resolveEmailAudience } from '@/lib/email/audience';

export const runtime = 'nodejs';

const PreviewSchema = z.object({
  mode: z.enum([
    'single',
    'registered_filtered',
    'registered_all',
    'leads_and_registered',
    'leads_only',
  ]),
  emailType: z.enum(['direct', 'transactional', 'announcement', 'newsletter']),
  targetExam: z.string().optional(),
  preparationStage: z.string().optional(),
  district: z.string().optional(),
  inactiveDays: z.number().int().min(0).optional(),
  selectedEmails: z.array(z.string()).optional(),
});

export async function POST(req: NextRequest) {
  const authRes = await authorizeAdminEmailApi(req, 'read');
  if ('response' in authRes) return authRes.response;

  try {
    const body = await req.json();
    const parsed = PreviewSchema.safeParse(body);
    if (!parsed.success) return zodErrorResponse(parsed.error);

    await connectDb();
    const recipients = await resolveEmailAudience(parsed.data);

    return apiOk({
      count: recipients.length,
      sample: recipients.slice(0, 10),
    });
  } catch (error: any) {
    console.error('POST /api/admin/emails/audience-preview error:', error);
    return apiError(error?.message || 'Failed to preview audience', 500);
  }
}

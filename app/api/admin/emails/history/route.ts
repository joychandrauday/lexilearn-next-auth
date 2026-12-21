import { NextRequest } from 'next/server';
import { connectDb } from '@/lib/db';
import EmailCampaign from '@/lib/models/EmailCampaign';
import EmailDeliveryLog from '@/lib/models/EmailDeliveryLog';
import { apiError, apiOk, parsePagination } from '@/lib/admin/api-guard';
import { authorizeAdminEmailApi } from '@/lib/email/admin-auth';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const authRes = await authorizeAdminEmailApi(req, 'read');
  if ('response' in authRes) return authRes.response;

  const url = new URL(req.url);
  const campaignId = url.searchParams.get('campaignId');
  const { page, limit, skip } = parsePagination(req, 20, 100);

  try {
    await connectDb();

    if (campaignId) {
      const [campaign, logs] = await Promise.all([
        EmailCampaign.findById(campaignId).lean(),
        EmailDeliveryLog.find({ campaignId }).sort({ sentAt: -1 }).limit(200).lean(),
      ]);
      if (!campaign) return apiError('Campaign not found', 404);
      return apiOk({ campaign, logs });
    }

    const [total, campaigns] = await Promise.all([
      EmailCampaign.countDocuments({}),
      EmailCampaign.find({})
        .select('-bodyHtml')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    return apiOk({
      campaigns,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error: any) {
    console.error('GET /api/admin/emails/history error:', error);
    return apiError(error?.message || 'Failed to load email history', 500);
  }
}

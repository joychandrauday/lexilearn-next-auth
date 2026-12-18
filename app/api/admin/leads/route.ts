import { NextRequest } from 'next/server';
import { connectDb } from '@/lib/db';
import UserProfile from '@/lib/models/UserProfile';
import SubscriberLead from '@/lib/models/SubscriberLead';
import { apiError, apiOk, parsePagination, requireAdminApi } from '@/lib/admin/api-guard';

export const runtime = 'nodejs';

function maskEmail(email: string): string {
  const [local, domain] = String(email || '').split('@');
  if (!domain) return '***';
  const visible = local.slice(0, 2);
  return `${visible}***@${domain}`;
}

// GET /api/admin/leads?page=1&limit=50
// Counts + recent leads (emails masked for Muse/read-only keys; no PII export via Muse key).
export async function GET(req: NextRequest) {
  const auth = requireAdminApi(req, 'read');
  if ('response' in auth) return auth.response;

  const { page, limit, skip } = parsePagination(req, 50, 200);
  const maskPii = auth.ctx.keyType !== 'admin' || auth.ctx.actor === 'muse';

  try {
    await connectDb();

    const [totalUsers, totalSubscriberLeads, users] = await Promise.all([
      UserProfile.countDocuments({}),
      SubscriberLead.countDocuments({}),
      UserProfile.find({})
        .select('name email targetExam lastActiveAt createdAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    const emails = (users as any[]).map((u) => u.email);
    const leadDocs = emails.length
      ? await SubscriberLead.find({ email: { $in: emails } }).select('email source').lean()
      : [];
    const sourceByEmail = new Map((leadDocs as any[]).map((l) => [l.email, l.source]));

    const leads = (users as any[]).map((u) => ({
      name: maskPii ? (u.name ? `${String(u.name).slice(0, 1)}***` : '') : u.name || '',
      email: maskPii ? maskEmail(u.email) : u.email,
      targetExam: u.targetExam || '',
      source: sourceByEmail.get(u.email) || 'unknown',
      createdAt: u.createdAt ?? null,
      lastActiveAt: u.lastActiveAt ?? null,
    }));

    const pagination = {
      page,
      limit,
      total: totalUsers,
      totalPages: Math.max(1, Math.ceil(totalUsers / limit)),
    };

    return apiOk(
      {
        counts: { totalUsers, totalSubscriberLeads },
        masked: maskPii,
        leads,
        pagination,
      },
      200,
      { leads, pagination }
    );
  } catch (error: any) {
    console.error('GET /api/admin/leads error:', error);
    return apiError(error.message || 'Server error', 500);
  }
}

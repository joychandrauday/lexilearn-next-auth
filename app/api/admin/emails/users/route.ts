import { NextRequest } from 'next/server';
import { connectDb } from '@/lib/db';
import UserProfile from '@/lib/models/UserProfile';
import { apiError, apiOk, parsePagination } from '@/lib/admin/api-guard';
import { authorizeAdminEmailApi } from '@/lib/email/admin-auth';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const authRes = await authorizeAdminEmailApi(req, 'read');
  if ('response' in authRes) return authRes.response;

  const { page, limit, skip } = parsePagination(req, 25, 100);
  const url = new URL(req.url);
  const search = (url.searchParams.get('search') || '').trim();
  const targetExam = (url.searchParams.get('targetExam') || '').trim();
  const preparationStage = (url.searchParams.get('preparationStage') || '').trim();
  const inactiveDays = Number(url.searchParams.get('inactiveDays') || '0');

  try {
    await connectDb();

    const query: Record<string, any> = {};
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ name: regex }, { email: regex }, { district: regex }];
    }
    if (targetExam) {
      query.targetExam = new RegExp(targetExam.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    }
    if (preparationStage) {
      query.preparationStage = preparationStage;
    }
    if (inactiveDays > 0) {
      const cutoff = new Date(Date.now() - inactiveDays * 24 * 60 * 60 * 1000);
      query.$and = [
        ...(query.$and || []),
        { $or: [{ lastActiveAt: { $lt: cutoff } }, { lastActiveAt: null }] },
      ];
    }

    const [total, users, examOptions] = await Promise.all([
      UserProfile.countDocuments(query),
      UserProfile.find(query)
        .select(
          'name email role targetExam preparationStage district streakCount lastActiveAt createdAt unsubscribedAt emailBounced'
        )
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      UserProfile.distinct('targetExam'),
    ]);

    return apiOk({
      users,
      examOptions: (examOptions as string[]).filter(Boolean),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error: any) {
    console.error('GET /api/admin/emails/users error:', error);
    return apiError(error?.message || 'Failed to load registered users', 500);
  }
}

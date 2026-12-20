import { NextRequest } from 'next/server';
import { connectDb } from '@/lib/db';
import AdminAuditLog from '@/lib/models/AdminAuditLog';
import { apiOk, authorizeAdmin, parsePagination } from '@/lib/admin/api-guard';

export const runtime = 'nodejs';

/** GET /api/admin/audit - paginated audit-log viewer. */
export async function GET(req: NextRequest) {
  const auth = await authorizeAdmin(req, 'read');
  if ('response' in auth) return auth.response;

  await connectDb();
  const sp = new URL(req.url).searchParams;
  const actor = (sp.get('actor') || '').trim();
  const endpoint = (sp.get('endpoint') || '').trim();
  const ok = sp.get('ok') || '';
  const { page, limit, skip } = parsePagination(req, 30, 200);

  const filter: Record<string, any> = {};
  if (actor) filter.actor = new RegExp(actor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  if (endpoint) filter.endpoint = new RegExp(endpoint.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  if (ok === 'true' || ok === 'false') filter.ok = ok === 'true';

  const [total, items] = await Promise.all([
    AdminAuditLog.countDocuments(filter),
    AdminAuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select('-payloadHash')
      .lean(),
  ]);

  return apiOk({
    items,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
}

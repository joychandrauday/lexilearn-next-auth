import { NextRequest, NextResponse } from 'next/server';
import { AdminAuthContext, AdminScope, authorizeAdmin } from '@/lib/admin/api-guard';

export async function authorizeAdminEmailApi(
  req: NextRequest,
  scope: AdminScope
): Promise<{ ctx: AdminAuthContext } | { response: NextResponse }> {
  const res = await authorizeAdmin(req, scope);
  if ('response' in res) return res;
  return { ctx: res.ctx };
}

import { NextRequest, NextResponse } from 'next/server';
import { auth as sessionAuth } from '@/lib/auth';
import { adminEmailsConfigured, isAdminEmail } from '@/lib/config/admin';
import {
  AdminAuthContext,
  AdminScope,
  apiError,
  requireAdminApi,
} from '@/lib/admin/api-guard';

export async function authorizeAdminEmailApi(
  req: NextRequest,
  scope: AdminScope
): Promise<{ ctx: AdminAuthContext } | { response: NextResponse }> {
  if (req.headers.has('x-owlprep-key')) {
    const keyRes = requireAdminApi(req, scope);
    if ('response' in keyRes) return keyRes;
    return { ctx: keyRes.ctx };
  }

  const session = await sessionAuth();
  const userEmail = session?.user?.email;

  if (!userEmail) {
    return { response: apiError('Unauthorized: Admin sign-in required', 401) };
  }

  if (adminEmailsConfigured() && !isAdminEmail(userEmail)) {
    return { response: apiError('Forbidden: Admin access required', 403) };
  }

  return {
    ctx: {
      actor: userEmail,
      scopes: ['read', 'daily-write', 'content-write', 'admin'],
      keyType: 'admin',
    },
  };
}

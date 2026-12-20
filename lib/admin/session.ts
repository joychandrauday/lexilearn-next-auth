import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { connectDb } from '@/lib/db';
import UserProfile from '@/lib/models/UserProfile';
import { isAdminIdentity } from '@/lib/config/admin';
import AdminAuditLog from '@/lib/models/AdminAuditLog';

export interface AdminIdentity {
  email: string;
  role: string;
  via: 'session';
}

/**
 * Resolve the signed-in admin from the NextAuth session.
 *
 * Accepted: allowlisted email (ADMIN_EMAILS / NEXT_PUBLIC_ADMIN_EMAILS /
 * ADMIN_EMAIL) or role ADMIN. The role in the JWT can be stale, so when the
 * token alone is not enough we re-check UserProfile.role in the DB.
 */
export async function getAdminIdentity(): Promise<AdminIdentity | null> {
  const session = await auth().catch(() => null);
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email) return null;

  let role = String(session?.user?.role || '').trim().toUpperCase();

  if (!isAdminIdentity(email, role)) {
    try {
      await connectDb();
      const dbUser = (await UserProfile.findOne({ email }).select('role').lean()) as any;
      if (dbUser?.role) role = String(dbUser.role).toUpperCase();
    } catch {
      /* DB unavailable: fall back to the session values */
    }
  }

  if (!isAdminIdentity(email, role)) return null;
  return { email, role: role || 'ADMIN', via: 'session' };
}

/**
 * Server-side guard for admin API handlers (defence in depth on top of
 * proxy.ts). Returns a response when the caller is not an admin.
 */
export async function requireAdminSession(): Promise<NextResponse | null> {
  const session = await auth().catch(() => null);
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email) {
    return NextResponse.json({ success: false, error: 'লগইন করুন — অ্যাডমিন সেশন নেই' }, { status: 401 });
  }
  const identity = await getAdminIdentity();
  if (!identity) {
    return NextResponse.json({ success: false, error: 'অ্যাডমিন অনুমতি নেই' }, { status: 403 });
  }
  return null;
}

/** Audit-log helper for session-authenticated admin actions. */
export async function recordSessionAction(params: {
  identity: AdminIdentity;
  method: string;
  endpoint: string;
  statusCode?: number;
  ok?: boolean;
  recordId?: string;
  responseSnapshot?: unknown;
  error?: string;
  startedAt?: number;
}) {
  try {
    await connectDb();
    await AdminAuditLog.create({
      actor: params.identity.email,
      scopes: ['read', 'daily-write', 'content-write', 'admin'],
      method: params.method,
      endpoint: params.endpoint,
      dryRun: false,
      statusCode: params.statusCode ?? 200,
      ok: params.ok ?? true,
      recordId: params.recordId || '',
      responseSnapshot: params.responseSnapshot ?? null,
      error: params.error || '',
      durationMs: params.startedAt ? Date.now() - params.startedAt : 0,
    });
  } catch (err) {
    console.warn('AdminAuditLog session write warning:', err);
  }
}

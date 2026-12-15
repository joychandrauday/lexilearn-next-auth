import { NextResponse } from 'next/server';
import { auth } from '../auth';
import { canEditEmail } from './editorial';

export { canEditEmail };
import { adminEmailsConfigured, isAdminEmail } from '../config/admin';

/**
 * Guard for editorial write APIs.
 *
 * Stricter than the legacy /admin pattern: a login session is always
 * required. When ADMIN_EMAILS is configured (recommended), the session
 * email must also be on the allowlist. Configure ADMIN_EMAILS on Vercel.
 */
export async function guardEditorial(): Promise<NextResponse | null> {
  const session = await auth().catch(() => null);
  const email = session?.user?.email;
  if (!email) {
    return NextResponse.json(
      { success: false, error: 'লগইন করো আগে — এই কাজ শুধু সম্পাদকদের জন্য' },
      { status: 401 }
    );
  }
  if (adminEmailsConfigured() && !isAdminEmail(email)) {
    return NextResponse.json({ success: false, error: 'এই কাজের অনুমতি তোমার নেই' }, { status: 403 });
  }
  return null;
}


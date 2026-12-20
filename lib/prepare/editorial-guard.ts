import { NextResponse } from 'next/server';
import { auth } from '../auth';
import { canEditEmail } from './editorial';

export { canEditEmail };
import { isAdminIdentity } from '../config/admin';

/**
 * Guard for editorial write APIs (and the editorial topic list).
 *
 * One rule, shared with proxy.ts and the rest of /admin:
 * a signed-in session is always required, and the session must be an admin
 * (allowlisted email OR role ADMIN). Fail closed - no "open when the
 * allowlist is missing" branch.
 */
export async function guardEditorial(): Promise<NextResponse | null> {
  const session = await auth().catch(() => null);
  const email = session?.user?.email;
  if (!email) {
    return NextResponse.json(
      { success: false, error: 'লগইন করুন আগে — এই কাজ শুধু অ্যাডমিনের জন্য' },
      { status: 401 }
    );
  }
  if (!isAdminIdentity(email, session?.user?.role)) {
    return NextResponse.json({ success: false, error: 'এই কাজের অনুমতি আপনার নেই' }, { status: 403 });
  }
  return null;
}

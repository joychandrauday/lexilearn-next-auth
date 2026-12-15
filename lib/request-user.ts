/**
 * Resolve the caller's email server-side.
 * Web: NextAuth session cookie. Mobile: Bearer JWT (lib/jwt.ts).
 * Never trust userEmail from the request body.
 */
import { auth } from './auth';
import { getMobileAuthUser } from './jwt';

export async function getRequestUserEmail(req: Request): Promise<string> {
  try {
    const session = await auth();
    const sessionEmail = session?.user?.email;
    if (sessionEmail) return sessionEmail.toLowerCase().trim();
  } catch {
    // no session context - fall through to mobile token
  }
  const mobile = await getMobileAuthUser(req);
  return (mobile?.email || '').toLowerCase().trim();
}

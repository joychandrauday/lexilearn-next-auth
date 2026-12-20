// Single source of truth for "who is an admin".
//
// Allowlist emails come from env only (never hardcoded):
//  - Server / edge: ADMIN_EMAILS (preferred), then NEXT_PUBLIC_ADMIN_EMAILS
//    for backwards compatibility.
//  - Browser: NEXT_PUBLIC_ADMIN_EMAILS only.
// ADMIN_EMAIL (legacy single-admin login) is also treated as an admin.
//
// Role ADMIN on a UserProfile session is accepted too. Never import DB code
// here: proxy.ts (edge) and client components both use these helpers.

function parseEmails(raw: string | undefined | null): string[] {
  return String(raw || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

function serverAllowlist(): string[] {
  const server = process.env.ADMIN_EMAILS;
  const pub = process.env.NEXT_PUBLIC_ADMIN_EMAILS;
  const legacy = process.env.ADMIN_EMAIL;
  const chosen = (server && server.trim() ? server : pub) || '';
  return [...new Set([...parseEmails(chosen), ...parseEmails(legacy)])];
}

const ADMIN_EMAILS: string[] =
  typeof window === 'undefined'
    ? serverAllowlist()
    : parseEmails(process.env.NEXT_PUBLIC_ADMIN_EMAILS);

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

/** One rule everywhere: allowlisted email OR an ADMIN role session. */
export function isAdminIdentity(email?: string | null, role?: string | null): boolean {
  const normalizedRole = String(role || '').trim().toUpperCase();
  return normalizedRole === 'ADMIN' || isAdminEmail(email);
}

export function adminEmailsConfigured(): boolean {
  return ADMIN_EMAILS.length > 0;
}

/** The admin allowlist, normalized. Safe to expose? No - server diagnostics only. */
export function adminAllowlist(): string[] {
  return [...ADMIN_EMAILS];
}

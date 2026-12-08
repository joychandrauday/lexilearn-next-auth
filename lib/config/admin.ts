// Admin allowlist for content-management controls (edit/delete/add).
// Admin: Joy Chandra Uday <joychandrauday@gmail.com> (approved 9 Dec 2026).
// Set NEXT_PUBLIC_ADMIN_EMAILS (client) and ADMIN_EMAILS (server) in Vercel
// env vars as a comma-separated list — see .env.example and
// docs/admin-setup.md. Never hardcode emails here.
const ADMIN_EMAILS: string[] = (process.env.NEXT_PUBLIC_ADMIN_EMAILS ||
  process.env.ADMIN_EMAILS ||
  '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.includes(email.toLowerCase());
}

export function adminEmailsConfigured(): boolean {
  return ADMIN_EMAILS.length > 0;
}

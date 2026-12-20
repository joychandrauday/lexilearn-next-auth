/**
 * Env presence report for the admin panel. NEVER reads values out - callers
 * only get booleans and human-readable purpose strings.
 */
export interface EnvStatus {
  name: string;
  present: boolean;
  effective: boolean;
  fallback: string;
  purpose: string;
}

function has(name: string): boolean {
  return Boolean(process.env[name]);
}

export function getEnvStatuses(): EnvStatus[] {
  const smtpReady = Boolean(
    process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
  );
  return [
    {
      name: 'AUTH_SECRET',
      present: has('AUTH_SECRET'),
      effective: has('AUTH_SECRET') || has('NEXTAUTH_SECRET'),
      fallback: has('NEXTAUTH_SECRET') ? 'NEXTAUTH_SECRET ব্যবহৃত হচ্ছে' : '',
      purpose: 'NextAuth সেশন টোকেন সাইন করার সিক্রেট',
    },
    {
      name: 'RESEND_API_KEY',
      present: has('RESEND_API_KEY'),
      effective: has('RESEND_API_KEY') || smtpReady,
      fallback: smtpReady ? 'SMTP ব্যবহৃত হচ্ছে' : '',
      purpose: 'ইমেইল পাঠানো (Resend); না থাকলে SMTP',
    },
    {
      name: 'IMAP_PASS',
      present: has('IMAP_PASS'),
      effective: has('IMAP_PASS') || has('SMTP_PASS'),
      fallback: has('SMTP_PASS') ? 'SMTP_PASS ব্যবহৃত হচ্ছে' : '',
      purpose: 'ইনবক্স সিঙ্ক (IMAP)',
    },
    {
      name: 'OWL_PREP_MUSE_KEY',
      present: has('OWL_PREP_MUSE_KEY'),
      effective: has('OWL_PREP_MUSE_KEY'),
      fallback: '',
      purpose: 'Muse-এর স্কোপড অ্যাডমিন API কী',
    },
    {
      name: 'OWL_PREP_READ_KEY',
      present: has('OWL_PREP_READ_KEY'),
      effective: has('OWL_PREP_READ_KEY'),
      fallback: '',
      purpose: 'রিড-অনলি অ্যাডমিন API কী',
    },
    {
      name: 'TELEGRAM_BOT_TOKEN',
      present: has('TELEGRAM_BOT_TOKEN'),
      effective: has('TELEGRAM_BOT_TOKEN') && has('TELEGRAM_CHAT_ID'),
      fallback: '',
      purpose: 'নতুন রেজিস্ট্রেশনের Telegram অ্যালার্ট',
    },
    {
      name: 'TELEGRAM_CHAT_ID',
      present: has('TELEGRAM_CHAT_ID'),
      effective: has('TELEGRAM_BOT_TOKEN') && has('TELEGRAM_CHAT_ID'),
      fallback: '',
      purpose: 'Telegram অ্যালার্ট কোন চ্যাটে যাবে',
    },
  ];
}

/** Critical gaps worth a banner on every admin page (names only). */
export function getAdminEnvWarnings(): string[] {
  const critical = new Set(['AUTH_SECRET', 'RESEND_API_KEY', 'IMAP_PASS']);
  return getEnvStatuses()
    .filter((s) => critical.has(s.name) && !s.effective)
    .map((s) => s.name);
}

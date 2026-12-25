/**
 * Telegram admin alerts. Reads TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID from
 * env; the token is never logged or returned in an error.
 */
export function telegramInfo() {
  const token = process.env.TELEGRAM_BOT_TOKEN || '';
  const chatId = process.env.TELEGRAM_CHAT_ID || '';
  return {
    configured: Boolean(token && chatId),
    needs: [
      ...(token ? [] : ['TELEGRAM_BOT_TOKEN']),
      ...(chatId ? [] : ['TELEGRAM_CHAT_ID']),
    ],
  };
}

function redact(value: unknown): string {
  let text = String((value as any)?.message || value || 'Unknown Telegram error');
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (token) text = text.split(token).join('[redacted]');
  return text.slice(0, 300);
}

export function escapeTelegramHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function sendTelegramToChat(
  chatId: string,
  text: string
): Promise<{ ok: boolean; skipped?: boolean; status?: number; error?: string }> {
  const token = process.env.TELEGRAM_BOT_TOKEN || '';
  if (!token || !chatId) {
    return { ok: false, skipped: true, error: 'Telegram bot token or chatId missing' };
  }

  const apiBase = (process.env.TELEGRAM_API_BASE || 'https://api.telegram.org').replace(/\/$/, '');
  try {
    const res = await fetch(`${apiBase}/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(8000),
    });
    const json: any = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) {
      return { ok: false, status: res.status, error: redact(json?.description || `HTTP ${res.status}`) };
    }
    return { ok: true, status: res.status };
  } catch (err) {
    return { ok: false, error: redact(err) };
  }
}

export async function sendTelegramMessage(
  text: string
): Promise<{ ok: boolean; skipped?: boolean; status?: number; error?: string }> {
  const chatId = process.env.TELEGRAM_CHAT_ID || '';
  if (!process.env.TELEGRAM_BOT_TOKEN || !chatId) {
    return { ok: false, skipped: true, error: `Telegram not configured: ${telegramInfo().needs.join(', ')}` };
  }
  return sendTelegramToChat(chatId, text);
}

/** Fire-and-forget alert on a genuinely new account. */
export async function notifyNewRegistration(input: {
  email: string;
  name?: string;
  source: string;
}) {
  if (!telegramInfo().configured) return { ok: false, skipped: true };

  const when = new Intl.DateTimeFormat('bn-BD', {
    timeZone: 'Asia/Dhaka',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date());

  const lines = [
    '🎉 <b>নতুন ইউজার রেজিস্ট্রেশন</b>',
    `📧 ${escapeTelegramHtml(input.email)}`,
    input.name ? `👤 ${escapeTelegramHtml(input.name)}` : '',
    `📍 সোর্স: ${escapeTelegramHtml(input.source)}`,
    `🕒 ${escapeTelegramHtml(when)}`,
  ].filter(Boolean);

  return sendTelegramMessage(lines.join('\n'));
}

/**
 * Admin-only login alert on the same channel as registration.
 * Strictly no password or IP address.
 */
export async function notifyUserLogin(input: {
  email: string;
  name?: string;
  targetExam?: string;
  previousActiveAt?: Date | string | null;
  provider?: string;
}) {
  if (!telegramInfo().configured) return { ok: false, skipped: true };

  const now = new Date();
  const when = new Intl.DateTimeFormat('bn-BD', {
    timeZone: 'Asia/Dhaka',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(now);

  let gapFlag = '';
  if (input.previousActiveAt) {
    const prev = new Date(input.previousActiveAt);
    if (!Number.isNaN(prev.getTime())) {
      const gapDays = Math.floor((now.getTime() - prev.getTime()) / (24 * 60 * 60 * 1000));
      if (gapDays > 7) {
        gapFlag = `⚠️ <b>৭+ দিন পর ফিরেছেন</b> (${gapDays} দিন বিরতি)`;
      }
    }
  }

  const lines = [
    '🔐 <b>ইউজার লগইন</b>',
    `👤 ${escapeTelegramHtml(input.name || input.email)} (${escapeTelegramHtml(input.email)})`,
    input.targetExam ? `🎯 লক্ষ্য: ${escapeTelegramHtml(input.targetExam)}` : '',
    input.provider ? `🔑 মাধ্যম: ${escapeTelegramHtml(input.provider)}` : '',
    gapFlag,
    `🕒 ${escapeTelegramHtml(when)}`,
  ].filter(Boolean);

  return sendTelegramMessage(lines.join('\n'));
}

/**
 * Fire-and-forget Telegram alert for any login/sign-in flow.
 * Sends registration alert on first-ever account creation, login alert otherwise.
 * Logs non-skipped delivery failures (token redacted) instead of failing silently.
 */
export function notifyAuthEvent(input: {
  isNew: boolean;
  email: string;
  name?: string;
  source: string;
  provider: string;
  targetExam?: string;
  previousActiveAt?: Date | string | null;
}) {
  const promise = input.isNew
    ? notifyNewRegistration({
        email: input.email,
        name: input.name,
        source: input.source,
      })
    : notifyUserLogin({
        email: input.email,
        name: input.name,
        targetExam: input.targetExam,
        previousActiveAt: input.previousActiveAt,
        provider: input.provider,
      });

  void promise
    .then((res) => {
      if (!res.ok && !res.skipped) {
        console.warn(`[telegram:${input.provider}] alert failed:`, res.error || res.status || 'unknown');
      }
    })
    .catch((err) => {
      console.warn(`[telegram:${input.provider}] alert error:`, redact(err));
    });

  return promise;
}

/** Daily admin digest: logins, completions, inactive 3d & 7d lists (no password/IP). */
export async function sendAdminDailyDigest(input: {
  dateStr: string;
  loginsCount: number;
  completions: { daily10: number; mocks: number; mistakeReviews: number; conceptAnswers: number };
  inactive3d: Array<{ email: string; name?: string }>;
  inactive7d: Array<{ email: string; name?: string }>;
}) {
  if (!telegramInfo().configured) return { ok: false, skipped: true };

  const fmtList = (rows: Array<{ email: string; name?: string }>) =>
    rows.length === 0
      ? '— কেউ নেই'
      : rows
          .slice(0, 10)
          .map((u) => `• ${escapeTelegramHtml(u.name || u.email)} (${escapeTelegramHtml(u.email)})`)
          .join('\n') + (rows.length > 10 ? `\n… আরও ${rows.length - 10} জন` : '');

  const lines = [
    `📊 <b>দৈনিক অ্যাডমিন ডাইজেস্ট (${escapeTelegramHtml(input.dateStr)})</b>`,
    `🔐 আজকের লগইন: <b>${input.loginsCount}</b> জন`,
    `✅ সম্পন্ন: Daily 10 (${input.completions.daily10}) · মক (${input.completions.mocks}) · ভুল রিভিশন (${input.completions.mistakeReviews}) · কনসেপ্ট (${input.completions.conceptAnswers})`,
    '',
    `⏳ <b>৩ দিন নিষ্ক্রিয় (${input.inactive3d.length} জন):</b>`,
    fmtList(input.inactive3d),
    '',
    `🚨 <b>৭ দিন নিষ্ক্রিয় (${input.inactive7d.length} জন):</b>`,
    fmtList(input.inactive7d),
  ];

  return sendTelegramMessage(lines.join('\n'));
}

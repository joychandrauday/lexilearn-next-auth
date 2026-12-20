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

export async function sendTelegramMessage(
  text: string
): Promise<{ ok: boolean; skipped?: boolean; status?: number; error?: string }> {
  const token = process.env.TELEGRAM_BOT_TOKEN || '';
  const chatId = process.env.TELEGRAM_CHAT_ID || '';
  if (!token || !chatId) {
    return { ok: false, skipped: true, error: `Telegram not configured: ${telegramInfo().needs.join(', ')}` };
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

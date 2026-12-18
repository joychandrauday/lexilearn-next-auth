const SITE_HOST = 'growwithowl.com';
const BASE_URL = `https://${SITE_HOST}`;
const DEFAULT_INDEXNOW_KEY = 'owlprep2026a7f9c3e1b4d892c5e3a1';

export function getIndexNowKey(): string {
  return (process.env.INDEXNOW_KEY || DEFAULT_INDEXNOW_KEY).trim();
}

export async function pingIndexNow(
  pathsOrUrls: string[]
): Promise<{ ok: boolean; status: number | null; submitted: number }> {
  const key = getIndexNowKey();
  const urlList = Array.from(
    new Set(
      pathsOrUrls
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p) => (p.startsWith('http') ? p : `${BASE_URL}${p.startsWith('/') ? p : `/${p}`}`))
    )
  ).slice(0, 100);

  if (!key || urlList.length === 0) {
    return { ok: false, status: null, submitted: 0 };
  }

  try {
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: SITE_HOST,
        key,
        keyLocation: `${BASE_URL}/${key}.txt`,
        urlList,
      }),
      signal: AbortSignal.timeout(3000),
    });
    return { ok: res.ok, status: res.status, submitted: urlList.length };
  } catch {
    return { ok: false, status: null, submitted: 0 };
  }
}

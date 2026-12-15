/**
 * Load Hind Siliguri for next/og ImageResponse.
 * The default OG font has no Bengali glyphs, so Bangla cards need this.
 * Files are served from /public/fonts (same origin as the request).
 */
export interface OgFont {
  name: string;
  data: ArrayBuffer;
  weight: 400 | 700;
  style: 'normal';
}

export async function loadOgFonts(req: Request): Promise<OgFont[]> {
  const fonts: OgFont[] = [];
  try {
    const [regular, bold] = await Promise.all([
      fetch(new URL('/fonts/HindSiliguri-Regular.ttf', req.url)).then((r) =>
        r.ok ? r.arrayBuffer() : null
      ),
      fetch(new URL('/fonts/HindSiliguri-Bold.ttf', req.url)).then((r) =>
        r.ok ? r.arrayBuffer() : null
      ),
    ]);
    if (regular) fonts.push({ name: 'HindSiliguri', data: regular, weight: 400, style: 'normal' });
    if (bold) fonts.push({ name: 'HindSiliguri', data: bold, weight: 700, style: 'normal' });
  } catch {
    // fall back to the default font; English lines still render
  }
  return fonts;
}

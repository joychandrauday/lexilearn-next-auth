/**
 * Client-side share-card image generator (1080x1350 PNG).
 *
 * Minimal design: cream background, ink headline, teal kicker, one gold rule,
 * small owl logo top-left + "OwlPrep", growwithowl.com in the footer.
 * Hind Siliguri is embedded from /public/fonts and awaited before drawing so
 * Bangla renders identically on every device.
 */

export interface ShareCardData {
  /** Small teal line above the headline, e.g. a date label. */
  kicker?: string;
  /** Main line(s). Real numbers only — built by callers from actual results. */
  headline: string;
  /** Short secondary lines under the headline. */
  lines?: string[];
}

export const SHARE_CARD_WIDTH = 1080;
export const SHARE_CARD_HEIGHT = 1350;

const COLORS = {
  bg: '#FBF6EE',
  ink: '#1A2E2A',
  teal: '#0F766E',
  gold: '#C5A880',
  muted: '#55665F',
  hairline: '#E4DAC3',
};

const FONT_FAMILY = `'OwlCardHind', 'Hind Siliguri', sans-serif`;

// ---------------------------------------------------------------- fonts

let fontsPromise: Promise<void> | null = null;

function loadHindSiliguri(): Promise<void> {
  if (fontsPromise) return fontsPromise;
  fontsPromise = (async () => {
    try {
      const faces = [
        new FontFace('OwlCardHind', 'url(/fonts/HindSiliguri-Regular.ttf)', { weight: '400' }),
        new FontFace('OwlCardHind', 'url(/fonts/HindSiliguri-Bold.ttf)', { weight: '700' }),
      ];
      const loaded = await Promise.all(faces.map((f) => f.load()));
      loaded.forEach((f) => document.fonts.add(f));
      // Wait until the faces are actually usable for measurement + drawing.
      await document.fonts.load('400 40px OwlCardHind', 'আজকের ১০');
      await document.fonts.load('700 40px OwlCardHind', 'আজকের ১০');
    } catch {
      // Fall back to the site-loaded Hind Siliguri (next/font) in canvas.
    }
  })();
  return fontsPromise;
}

// ---------------------------------------------------------------- logo

let logoPromise: Promise<HTMLCanvasElement | null> | null = null;

/**
 * /iconflat.png is the magenta owl on an opaque black square. For a cream
 * card we make everything outside the owl's magenta span (per row)
 * transparent — that keeps the black eye linework intact, unlike a flood
 * fill (the linework touches the silhouette edge and would leak) — then
 * crop to the artwork's bounding box.
 */
function loadLogoCanvas(): Promise<HTMLCanvasElement | null> {
  if (logoPromise) return logoPromise;
  logoPromise = (async () => {
    try {
      const img = new Image();
      img.src = '/iconflat.png';
      await img.decode();

      // Step-downscale (6969 -> 1440 -> 720) so thin magenta strokes around
      // the eyes are not blended into the black background by one big resize.
      const S = 720;
      const src = document.createElement('canvas');
      src.width = S;
      src.height = S;
      const sctx = src.getContext('2d', { willReadFrequently: true });
      if (!sctx) return null;
      const mid = document.createElement('canvas');
      mid.width = 1440;
      mid.height = 1440;
      mid.getContext('2d')?.drawImage(img, 0, 0, 1440, 1440);
      sctx.drawImage(mid, 0, 0, S, S);

      const imageData = sctx.getImageData(0, 0, S, S);
      const d = imageData.data;
      // Per-row span mask: the owl's magenta pixels define the silhouette per
      // row; everything outside that span is background -> transparent.
      // (A plain flood-fill leaks: the black linework touches the silhouette
      // edge, so it would eat the pupils/outlines. Keeping everything inside
      // the magenta span preserves the linework exactly.)
      const isMagenta = (i: number) => d[i] > 140 && d[i] - d[i + 1] > 70;
      for (let y = 0; y < S; y++) {
        let minX = -1;
        let maxX = -1;
        for (let x = 0; x < S; x++) {
          if (isMagenta((y * S + x) * 4)) {
            if (minX === -1) minX = x;
            maxX = x;
          }
        }
        if (minX === -1) {
          for (let x = 0; x < S; x++) d[(y * S + x) * 4 + 3] = 0;
          continue;
        }
        for (let x = 0; x < minX; x++) d[(y * S + x) * 4 + 3] = 0;
        for (let x = maxX + 1; x < S; x++) d[(y * S + x) * 4 + 3] = 0;
      }
      sctx.putImageData(imageData, 0, 0);

      // Crop to content.
      let minX = S;
      let minY = S;
      let maxX = -1;
      let maxY = -1;
      for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
          if (d[(y * S + x) * 4 + 3] > 0) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX < 0) return src;
      const pad = 4;
      minX = Math.max(0, minX - pad);
      minY = Math.max(0, minY - pad);
      maxX = Math.min(S - 1, maxX + pad);
      maxY = Math.min(S - 1, maxY + pad);
      const out = document.createElement('canvas');
      out.width = maxX - minX + 1;
      out.height = maxY - minY + 1;
      out.getContext('2d')?.drawImage(src, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
      return out;
    } catch {
      return null;
    }
  })();
  return logoPromise;
}

// ---------------------------------------------------------------- text

/** Wrap by words (never inside a Bangla word); hard-break only huge tokens. */
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const out: string[] = [];
  for (const paragraph of text.split('\n')) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    let line = '';
    const fits = (s: string) => ctx.measureText(s).width <= maxWidth;

    const hardBreak = (word: string) => {
      let chunk = '';
      for (const ch of Array.from(word)) {
        if (chunk && !fits(chunk + ch)) {
          out.push(chunk);
          chunk = ch;
        } else {
          chunk += ch;
        }
      }
      if (chunk) out.push(chunk);
    };

    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (fits(candidate)) {
        line = candidate;
      } else {
        if (line) out.push(line);
        if (fits(word)) {
          line = word;
        } else {
          hardBreak(word);
          line = '';
        }
      }
    }
    if (line) out.push(line);
  }
  return out;
}

function pickHeadline(
  ctx: CanvasRenderingContext2D,
  headline: string,
  maxWidth: number
): { size: number; lines: string[] } {
  const sizes = [108, 96, 84, 72, 60, 52];
  let fallback: { size: number; lines: string[] } | null = null;
  for (const size of sizes) {
    ctx.font = `700 ${size}px ${FONT_FAMILY}`;
    const lines = wrapText(ctx, headline, maxWidth);
    fallback = { size, lines };
    if (lines.length <= 3) return fallback;
  }
  return fallback as { size: number; lines: string[] };
}

// ---------------------------------------------------------------- render

export async function generateShareCard(data: ShareCardData): Promise<Blob> {
  await loadHindSiliguri();
  const logo = await loadLogoCanvas();

  const canvas = document.createElement('canvas');
  canvas.width = SHARE_CARD_WIDTH;
  canvas.height = SHARE_CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D not available');

  const X = 96;
  const maxW = SHARE_CARD_WIDTH - X * 2;

  // Background
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

  // Header: owl logo + wordmark, top-left
  let headerRight = X;
  if (logo) {
    const logoH = 88;
    const logoW = Math.round((logo.width / logo.height) * logoH);
    ctx.drawImage(logo, X, 80, logoW, logoH);
    headerRight = X + logoW + 26;
  }
  ctx.fillStyle = COLORS.ink;
  ctx.font = `700 46px ${FONT_FAMILY}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('OwlPrep', headerRight === X ? X : headerRight, 80 + 46);
  ctx.textBaseline = 'alphabetic';

  // Content block
  let y = 372;

  // Gold rule
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.roundRect(X, y, 120, 8, 4);
  ctx.fill();
  y += 8;

  if (data.kicker) {
    y += 66;
    ctx.fillStyle = COLORS.teal;
    ctx.font = `700 38px ${FONT_FAMILY}`;
    const kickerLines = wrapText(ctx, data.kicker, maxW).slice(0, 2);
    for (const line of kickerLines) {
      ctx.fillText(line, X, y);
      y += 52;
    }
    y += 8;
  }

  // Headline
  y += 34;
  const { size, lines: headlineLines } = pickHeadline(ctx, data.headline, maxW);
  ctx.fillStyle = COLORS.ink;
  ctx.font = `700 ${size}px ${FONT_FAMILY}`;
  const headlineStep = Math.round(size * 1.38);
  for (const line of headlineLines) {
    y += headlineStep * 0.82;
    ctx.fillText(line, X, y);
    y += headlineStep * 0.18;
  }

  // Secondary lines
  const extra = (data.lines || []).filter(Boolean);
  if (extra.length && y < SHARE_CARD_HEIGHT - 340) {
    y += 52;
    ctx.fillStyle = COLORS.muted;
    ctx.font = `400 43px ${FONT_FAMILY}`;
    for (const raw of extra.slice(0, 4)) {
      for (const line of wrapText(ctx, raw, maxW)) {
        if (y > SHARE_CARD_HEIGHT - 280) break;
        y += 60;
        ctx.fillText(line, X, y);
      }
    }
  }

  // Footer hairline + domain
  const footerLineY = SHARE_CARD_HEIGHT - 156;
  ctx.strokeStyle = COLORS.hairline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(X, footerLineY);
  ctx.lineTo(SHARE_CARD_WIDTH - X, footerLineY);
  ctx.stroke();

  ctx.fillStyle = COLORS.teal;
  ctx.font = `700 34px ${FONT_FAMILY}`;
  ctx.fillText('growwithowl.com', X, SHARE_CARD_HEIGHT - 88);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to render share card'));
    }, 'image/png');
  });
}

/** True when the browser can share files via the Web Share API. */
export function canShareCardFile(file: File): boolean {
  try {
    return typeof navigator !== 'undefined' && !!navigator.canShare && navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

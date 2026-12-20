/**
 * Plain-text circular note → structured blocks.
 * Notes are written by admins as plain text with section headings, bullets,
 * numbered steps, Q/A pairs and URLs. Rendering them as one paragraph hides
 * all of that structure, so parse it once here (pure, testable).
 */
export type NoteBlock =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'bullets'; items: string[] }
  | { type: 'steps'; items: string[] }
  | { type: 'faq'; items: Array<{ question: string; answer: string }> }
  | { type: 'source'; text: string };

const KNOWN_HEADINGS = new Set([
  'এক নজরে',
  'কে আবেদন করতে পারবেন',
  'কে আবেদন করতে পারবে',
  'আবেদনের ধাপ',
  'সাধারণ ভুল যেগুলো এড়াবেন',
  'আবেদনের পর প্রস্তুতি শুরু করুন',
  'সাধারণ জিজ্ঞাসা',
  'জরুরি তারিখ',
  'যোগ্যতা',
  'বেতন ও সুবিধা',
]);

const BULLET = /^[-–•*]\s+/;
const STEP = /^[০-৯0-9]+[.)]\s+/;
const FAQ_Q = /^প্রশ্ন[:：]\s*/;
const FAQ_A = /^উত্তর[:：]\s*/;
const SOURCE_LINE = /^মূল বিজ্ঞপ্তি[:：]\s*/;

function cleanHeading(value: string): string {
  return value.replace(/[:：]\s*$/, '').trim();
}

function isHeadingLine(line: string, next: string): boolean {
  if (KNOWN_HEADINGS.has(cleanHeading(line))) return true;
  if (!next) return false;
  if (line.length > 70 || /[।!?]$/.test(line)) return false;
  return BULLET.test(next) || STEP.test(next);
}

export function parseCircularNote(note: string | null | undefined): NoteBlock[] {
  const lines = String(note || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim());
  const blocks: NoteBlock[] = [];
  let i = 0;

  const nextNonEmpty = (from: number): string => {
    for (let j = from; j < lines.length; j++) if (lines[j]) return lines[j];
    return '';
  };

  while (i < lines.length) {
    const line = lines[i];
    if (!line) {
      i += 1;
      continue;
    }

    if (SOURCE_LINE.test(line)) {
      blocks.push({ type: 'source', text: line.replace(SOURCE_LINE, '').trim() });
      i += 1;
      continue;
    }

    if (FAQ_Q.test(line)) {
      const items: Array<{ question: string; answer: string }> = [];
      while (i < lines.length && FAQ_Q.test(lines[i])) {
        const question = lines[i].replace(FAQ_Q, '').trim();
        i += 1;
        while (i < lines.length && !lines[i]) i += 1;
        let answer = '';
        if (i < lines.length && FAQ_A.test(lines[i])) {
          answer = lines[i].replace(FAQ_A, '').trim();
          i += 1;
          while (i < lines.length && lines[i] && !FAQ_Q.test(lines[i]) && !BULLET.test(lines[i]) && !STEP.test(lines[i])) {
            answer += ` ${lines[i].trim()}`;
            i += 1;
          }
        }
        items.push({ question, answer });
        while (i < lines.length && !lines[i]) i += 1;
      }
      blocks.push({ type: 'faq', items });
      continue;
    }

    if (BULLET.test(line) || STEP.test(line)) {
      const isStep = STEP.test(line);
      const marker = isStep ? STEP : BULLET;
      const items: string[] = [];
      while (i < lines.length) {
        const current = lines[i];
        if (!current) {
          // A blank line ends the list unless the next line is the same list.
          const next = nextNonEmpty(i + 1);
          if (next && marker.test(next)) {
            i += 1;
            continue;
          }
          break;
        }
        if (marker.test(current)) {
          items.push(current.replace(marker, '').trim());
          i += 1;
          continue;
        }
        if (BULLET.test(current) || STEP.test(current) || isHeadingLine(current, nextNonEmpty(i + 1))) break;
        // Wrapped continuation of the previous item.
        if (items.length) items[items.length - 1] += ` ${current}`;
        i += 1;
      }
      blocks.push(isStep ? { type: 'steps', items } : { type: 'bullets', items });
      continue;
    }

    if (isHeadingLine(line, nextNonEmpty(i + 1))) {
      blocks.push({ type: 'heading', text: cleanHeading(line) });
      i += 1;
      continue;
    }

    // Paragraph: stop at a blank line or the start of another block.
    const parts: string[] = [line];
    i += 1;
    while (i < lines.length) {
      const current = lines[i];
      if (!current) break;
      if (BULLET.test(current) || STEP.test(current) || FAQ_Q.test(current) || SOURCE_LINE.test(current)) break;
      if (isHeadingLine(current, nextNonEmpty(i + 1))) break;
      parts.push(current);
      i += 1;
    }
    blocks.push({ type: 'paragraph', text: parts.join(' ') });
  }

  return blocks;
}

export interface LinkPart {
  type: 'text' | 'link';
  value: string;
  href?: string;
}

/** Split text into plain/link parts; bare domains get https://. */
export function linkifyParts(text: string): LinkPart[] {
  const re = /(https?:\/\/[^\s<>()]+|(?:[a-z0-9-]+\.)+(?:com|bd|org|net|edu|gov)(?:\/[^\s<>()]*)?)/gi;
  const parts: LinkPart[] = [];
  let last = 0;
  let match: RegExpExecArray | null;

  while ((match = re.exec(text))) {
    let raw = match[0];
    let trailing = '';
    while (/[।,;:!?]$/.test(raw)) {
      trailing = raw.slice(-1) + trailing;
      raw = raw.slice(0, -1);
    }
    if (match.index > last) parts.push({ type: 'text', value: text.slice(last, match.index) });
    if (raw) {
      parts.push({
        type: 'link',
        value: raw,
        href: /^https?:\/\//i.test(raw) ? raw : `https://${raw}`,
      });
    }
    if (trailing) parts.push({ type: 'text', value: trailing });
    last = match.index + match[0].length;
  }

  if (last < text.length) parts.push({ type: 'text', value: text.slice(last) });
  return parts;
}

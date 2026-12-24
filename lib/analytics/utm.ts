export type FacebookMedium = 'page' | 'group' | 'reel';

export type FacebookPostType =
  | 'daily10'
  | 'topic-note'
  | 'bb-ad'
  | 'focus-writing'
  | 'circular'
  | 'words'
  | 'question-bank';

export const POST_TYPE_TARGETS: Record<
  FacebookPostType,
  { labelBn: string; defaultPath: string; defaultTopic: string }
> = {
  daily10: {
    labelBn: 'আজকের Daily-10',
    defaultPath: '/daily-10',
    defaultTopic: 'daily-set',
  },
  'topic-note': {
    labelBn: 'টপিক নোট (/prepare)',
    defaultPath: '/prepare/bcs/english',
    defaultTopic: 'english-grammar',
  },
  'bb-ad': {
    labelBn: 'BB AD হাব (/prepare/bb-ad)',
    defaultPath: '/prepare/bb-ad',
    defaultTopic: 'bb-ad-syllabus',
  },
  'focus-writing': {
    labelBn: 'ফোকাস রাইটিং (/focus-writing)',
    defaultPath: '/focus-writing',
    defaultTopic: 'focus-writing-blueprint',
  },
  circular: {
    labelBn: 'সার্কুলার (/circulars)',
    defaultPath: '/circulars',
    defaultTopic: 'govt-job-deadlines',
  },
  words: {
    labelBn: 'শব্দভাণ্ডার (/words)',
    defaultPath: '/words',
    defaultTopic: 'high-yield-vocab',
  },
  'question-bank': {
    labelBn: 'প্রশ্নব্যাংক (/question-bank)',
    defaultPath: '/question-bank',
    defaultTopic: 'bcs-pyq',
  },
};

function sanitizeSlug(raw: string): string {
  return (
    raw
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'general'
  );
}

/**
 * Generates a canonical Facebook UTM deep-link per docs/utm.md.
 */
export function buildFacebookUtmLink(input: {
  postType: FacebookPostType;
  medium: FacebookMedium;
  date: string;
  topicSlug?: string;
  customPath?: string;
  baseUrl?: string;
}): string {
  const base = (input.baseUrl || 'https://growwithowl.com').replace(/\/+$/, '');
  const preset = POST_TYPE_TARGETS[input.postType];
  const rawPath = (input.customPath || preset.defaultPath).trim();
  const safePath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
  const url = new URL(`${base}${safePath}`);

  const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(input.date)
    ? input.date
    : new Date().toISOString().slice(0, 10);
  const slug = sanitizeSlug(input.topicSlug || preset.defaultTopic);

  url.searchParams.set('utm_source', 'facebook');
  url.searchParams.set('utm_medium', input.medium);
  url.searchParams.set('utm_campaign', `${input.postType}-${cleanDate}`);
  url.searchParams.set('utm_content', slug);

  return url.toString();
}

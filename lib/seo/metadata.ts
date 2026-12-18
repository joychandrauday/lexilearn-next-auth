import type { Metadata } from 'next';

const BASE_URL = 'https://growwithowl.com';

export function buildCanonicalAlternates(pathOrUrl: string): NonNullable<Metadata['alternates']> {
  const url = pathOrUrl.startsWith('http')
    ? pathOrUrl
    : `${BASE_URL}${pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`}`;
  return {
    canonical: url,
    languages: {
      'bn-BD': url,
      bn: url,
    },
  };
}

export function buildOgImageUrl(opts: { title: string; sub?: string; badge?: string }): string {
  const params = new URLSearchParams({
    title: opts.title,
    ...(opts.sub ? { sub: opts.sub } : {}),
    ...(opts.badge ? { badge: opts.badge } : {}),
  });
  return `${BASE_URL}/api/og?${params.toString()}`;
}

export function buildOgMetadata(opts: {
  title: string;
  description: string;
  path: string;
  badge?: string;
  type?: 'website' | 'article';
}): NonNullable<Metadata['openGraph']> {
  const url = opts.path.startsWith('http')
    ? opts.path
    : `${BASE_URL}${opts.path.startsWith('/') ? opts.path : `/${opts.path}`}`;
  return {
    title: opts.title,
    description: opts.description,
    url,
    siteName: 'OwlPrep by Grow With Owl',
    locale: 'bn_BD',
    type: opts.type || 'website',
    images: [
      {
        url: buildOgImageUrl({
          title: opts.title,
          sub: opts.description,
          badge: opts.badge || 'OwlPrep',
        }),
        width: 1200,
        height: 675,
        alt: opts.title,
      },
    ],
  };
}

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

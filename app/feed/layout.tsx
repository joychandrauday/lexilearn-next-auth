import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import JsonLd from '../../components/seo/JsonLd';
import { buildBreadcrumbSchema } from '../../lib/seo/schema';

export const metadata: Metadata = {
  title: 'প্রস্তুতি ফিড ও মাইক্রো-ক্যাপসুল',
  description:
    'বিসিএস ও ব্যাংক প্রস্তুতির ছোট ছোট ক্যাপসুল: গ্রামার রুল, ভোকাবুলারি, এমসিকিউ কুইজ ও সম্পাদকীয় শব্দ এক জায়গায়।',
  alternates: {
    canonical: 'https://growwithowl.com/feed',
    languages: { 'bn-BD': 'https://growwithowl.com/feed', bn: 'https://growwithowl.com/feed' },
  },
  openGraph: {
    title: 'প্রস্তুতি ফিড ও মাইক্রো-ক্যাপসুল',
    description:
      'বিসিএস ও ব্যাংক প্রস্তুতির ছোট ক্যাপসুল: গ্রামার রুল, ভোকাবুলারি, এমসিকিউ কুইজ ও সম্পাদকীয় শব্দ।',
    url: 'https://growwithowl.com/feed',
    siteName: 'OwlPrep by Grow With Owl',
    locale: 'bn_BD',
    type: 'website',
    images: [
      {
        url: 'https://growwithowl.com/og-image.png',
        width: 1200,
        height: 630,
        alt: 'OwlPrep — প্রস্তুতি ফিড ও মাইক্রো-ক্যাপসুল',
      },
    ],
  },
};

export default function FeedLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'হোম', url: '/' },
          { name: 'প্রস্তুতি ফিড', url: '/feed' },
        ])}
      />
      {children}
    </>
  );
}

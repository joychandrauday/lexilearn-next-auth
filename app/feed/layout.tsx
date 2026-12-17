import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'প্রস্তুতি ফিড ও মাইক্রো-ক্যাপসুল',
  description:
    'বিসিএস ও ব্যাংক প্রস্তুতির ছোট ছোট ক্যাপসুল: গ্রামার রুল, ভোকাবুলারি, এমসিকিউ কুইজ ও সম্পাদকীয় শব্দ এক জায়গায়।',
  alternates: { canonical: 'https://growwithowl.com/feed' },
  openGraph: {
    title: 'প্রস্তুতি ফিড ও মাইক্রো-ক্যাপসুল',
    description:
      'বিসিএস ও ব্যাংক প্রস্তুতির ছোট ক্যাপসুল: গ্রামার রুল, ভোকাবুলারি, এমসিকিউ কুইজ ও সম্পাদকীয় শব্দ।',
    url: 'https://growwithowl.com/feed',
    type: 'website',
  },
};

export default function FeedLayout({ children }: { children: ReactNode }) {
  return children;
}

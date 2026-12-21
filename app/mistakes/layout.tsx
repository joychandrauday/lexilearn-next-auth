import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'ভুলের খাতা ও রিভিশন',
  description:
    'কুইজ ও ফ্ল্যাশকার্ডে ভুল হওয়া প্রশ্নগুলো স্বয়ংক্রিয়ভাবে জমা থাকে; পরীক্ষার আগে এক জায়গায় রিভিশন করুন।',
  alternates: {
    canonical: 'https://growwithowl.com/mistakes',
    languages: { 'bn-BD': 'https://growwithowl.com/mistakes', bn: 'https://growwithowl.com/mistakes' },
  },
  robots: { index: false, follow: false },
  openGraph: {
    title: 'ভুলের খাতা ও রিভিশন',
    description:
      'কুইজ ও ফ্ল্যাশকার্ডে ভুল হওয়া প্রশ্নগুলো এক জায়গায় রিভিশন করুন।',
    url: 'https://growwithowl.com/mistakes',
    type: 'website',
  },
};

export default function MistakesLayout({ children }: { children: ReactNode }) {
  return children;
}

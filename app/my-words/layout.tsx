import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'আমার সংরক্ষিত শব্দ',
  description: 'আপনার সংরক্ষিত শব্দ ও ডেক এক জায়গায় দেখুন, রিভিশন করুন এবং পরীক্ষার আগে ঝালাই করুন।',
  alternates: {
    canonical: 'https://growwithowl.com/my-words',
    languages: { 'bn-BD': 'https://growwithowl.com/my-words', bn: 'https://growwithowl.com/my-words' },
  },
  robots: { index: false, follow: false },
};

export default function MyWordsLayout({ children }: { children: ReactNode }) {
  return children;
}

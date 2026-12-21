import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildCanonicalAlternates } from '../../../lib/seo/metadata';

export const metadata: Metadata = {
  title: 'বাংলাদেশ ব্যাংক AD মিসটেক ভল্ট',
  description: 'পরীক্ষায় ভুল হওয়া প্রশ্ন, ভুলের ধরন ও সংশোধনের নিয়ম লগ করে বারবার ঝালাই করুন।',
  alternates: buildCanonicalAlternates('/bank-ad-60/mistakes'),
  robots: { index: false, follow: false },
};

export default function BankAdMistakesLayout({ children }: { children: ReactNode }) {
  return children;
}

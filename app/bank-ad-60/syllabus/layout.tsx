import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildCanonicalAlternates } from '../../../lib/seo/metadata';

export const metadata: Metadata = {
  // absolute: the root title template does not reach two layout levels down.
  title: { absolute: 'বাংলাদেশ ব্যাংক AD সিলেবাস ও টপিক অগ্রগতি ট্র্যাকার | OwlPrep (Grow With Owl)' },
  description:
    'বাংলাদেশ ব্যাংক সহকারী পরিচালক (AD) পরীক্ষার পূর্ণ সিলেবাস অনুযায়ী বিষয়ভিত্তিক টপিক তালিকা দেখুন এবং নিজের অগ্রগতি ট্র্যাক করুন।',
  alternates: buildCanonicalAlternates('/bank-ad-60/syllabus'),
};

export default function BankAdSyllabusLayout({ children }: { children: ReactNode }) {
  return children;
}

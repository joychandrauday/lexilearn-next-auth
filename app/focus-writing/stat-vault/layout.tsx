import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildCanonicalAlternates } from '../../../lib/seo/metadata';

export const metadata: Metadata = {
  // absolute: the root title template does not reach two layout levels down.
  title: { absolute: 'ইকোনমিক স্ট্যাট ভল্ট — ব্যাংক ও বিসিএস লিখিত পরীক্ষার অর্থনৈতিক উপাত্ত | OwlPrep (Grow With Owl)' },
  description:
    'বাংলাদেশ ব্যাংক AD ও সমন্বিত ব্যাংক লিখিত পরীক্ষায় ফোকাস রাইটিংয়ে পূর্ণ নম্বর পেতে ২০২৪–২০২৬ সালের প্রকৃত অর্থনৈতিক উপাত্ত ফ্ল্যাশকার্ডে মুখস্থ করুন।',
  alternates: buildCanonicalAlternates('/focus-writing/stat-vault'),
};

export default function StatVaultLayout({ children }: { children: ReactNode }) {
  return children;
}

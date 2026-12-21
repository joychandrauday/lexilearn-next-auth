import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildCanonicalAlternates } from '../../../lib/seo/metadata';

export const metadata: Metadata = {
  title: 'বাংলাদেশ ব্যাংক AD রিসোর্স লাইব্রেরি',
  description: 'আপনার সংরক্ষিত পড়ার রিসোর্স, গুরুত্ব ও সম্পন্নতার অবস্থা এক জায়গায় সাজিয়ে রাখুন।',
  alternates: buildCanonicalAlternates('/bank-ad-60/resources'),
  robots: { index: false, follow: false },
};

export default function BankAdResourcesLayout({ children }: { children: ReactNode }) {
  return children;
}

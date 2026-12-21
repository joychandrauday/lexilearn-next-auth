import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildCanonicalAlternates } from '../../lib/seo/metadata';

export const metadata: Metadata = {
  title: 'আমার ড্যাশবোর্ড',
  description: 'আপনার প্রস্তুতির অগ্রগতি, স্কোর, স্ট্রিক ও দুর্বলতা এক নজরে — ব্যক্তিগত ড্যাশবোর্ড।',
  alternates: buildCanonicalAlternates('/dashboard'),
  robots: { index: false, follow: false },
};

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return children;
}

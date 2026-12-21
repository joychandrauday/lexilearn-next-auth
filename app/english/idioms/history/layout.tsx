import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildCanonicalAlternates } from '../../../../lib/seo/metadata';

export const metadata: Metadata = {
  title: 'আমার ইডিয়ম ব্যাচ হিস্টোরি',
  description: 'আপনার সম্পন্ন ইডিয়ম ব্যাচ, মাস্টার্ড শব্দ ও অগ্রগতির হিস্টোরি এক জায়গায়।',
  alternates: buildCanonicalAlternates('/english/idioms/history'),
  robots: { index: false, follow: false },
};

export default function IdiomsHistoryLayout({ children }: { children: ReactNode }) {
  return children;
}

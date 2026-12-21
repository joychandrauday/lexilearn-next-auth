import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildCanonicalAlternates } from '../../lib/seo/metadata';

export const metadata: Metadata = {
  title: 'নিউজলেটার আনসাবস্ক্রাইব',
  description: 'ইমেইল থেকে পাঠানো লিংক দিয়ে OwlPrep নিউজলেটার থেকে আনসাবস্ক্রাইব করুন।',
  alternates: buildCanonicalAlternates('/unsubscribe'),
  robots: { index: false, follow: false },
};

export default function UnsubscribeLayout({ children }: { children: ReactNode }) {
  return children;
}

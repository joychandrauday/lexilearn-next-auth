import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildCanonicalAlternates } from '../../lib/seo/metadata';

export const metadata: Metadata = {
  title: 'আমার নোটিফিকেশন',
  description: 'আপনার OwlPrep অ্যাকাউন্টের নোটিফিকেশন: পড়া/অপড়া অবস্থাসহ সর্বশেষ আপডেট এক জায়গায়।',
  alternates: buildCanonicalAlternates('/notifications'),
  robots: { index: false, follow: false },
};

export default function NotificationsLayout({ children }: { children: ReactNode }) {
  return children;
}

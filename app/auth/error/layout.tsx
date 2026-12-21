import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildCanonicalAlternates } from '../../../lib/seo/metadata';

export const metadata: Metadata = {
  title: 'সাইন-ইন ত্রুটি',
  description: 'সাইন-ইন চলাকালীন ত্রুটি ঘটলে এখান থেকে আবার চেষ্টা করুন বা হোমপেজে ফিরে যান।',
  alternates: buildCanonicalAlternates('/auth/error'),
};

export default function AuthErrorLayout({ children }: { children: ReactNode }) {
  return children;
}

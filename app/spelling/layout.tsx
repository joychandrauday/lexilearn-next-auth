import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildCanonicalAlternates } from '../../lib/seo/metadata';

export const metadata: Metadata = {
  title: 'বানান শুদ্ধিকরণ ও কনফিউজিং শব্দজোড় প্র্যাকটিস',
  description:
    'বিসিএস ও ব্যাংকে বারবার আসা বিভ্রান্তিকর বানানের ফাঁদ এবং হোমোফোন শব্দজোড় মজার ট্রিক দিয়ে স্থায়ীভাবে মনে রাখুন।',
  alternates: buildCanonicalAlternates('/spelling'),
};

export default function SpellingLayout({ children }: { children: ReactNode }) {
  return children;
}

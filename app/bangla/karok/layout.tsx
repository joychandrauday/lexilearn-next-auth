import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildCanonicalAlternates } from '../../../lib/seo/metadata';

export const metadata: Metadata = {
  // absolute: the root title template does not reach two layout levels down.
  title: { absolute: 'কারক ও বিভক্তি মাস্টারক্লাস — বিসিএস ও ব্যাংক বাংলা ব্যাকরণ | OwlPrep (Grow With Owl)' },
  description:
    'কারক নির্ণয়ের কৌশল ও বিভক্তির নিয়ম নিয়ে বিসিএস ও ব্যাংক পরীক্ষার বাংলা প্রস্তুতির বিশেষ মডিউল।',
  alternates: buildCanonicalAlternates('/bangla/karok'),
};

export default function KarokLayout({ children }: { children: ReactNode }) {
  return children;
}

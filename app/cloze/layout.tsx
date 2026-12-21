import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildCanonicalAlternates } from '../../lib/seo/metadata';

export const metadata: Metadata = {
  title: 'ক্লজ টেস্ট ও প্রিপজিশন প্র্যাকটিস — বিসিএস ও ব্যাংক ইংরেজি',
  description:
    'বিসিএস ও ব্যাংক প্রিলিমিনারির সবচেয়ে ঝুঁকিপূর্ণ Appropriate Preposition ও Group Verb কনটেক্সটে পূরণ করে আয়ত্ত করুন — বাংলা অর্থ, নিয়মের ব্যাখ্যা ও মনেমোনিকসহ।',
  alternates: buildCanonicalAlternates('/cloze'),
};

export default function ClozeLayout({ children }: { children: ReactNode }) {
  return children;
}

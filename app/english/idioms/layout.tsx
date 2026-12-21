import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildCanonicalAlternates } from '../../../lib/seo/metadata';

export const metadata: Metadata = {
  title: 'ইংরেজি ইডিয়ম ও ফ্রেজ প্র্যাকটিস — বিসিএস ও ব্যাংক ভোকাবুলারি',
  description:
    'বিসিএস ও ব্যাংক নিয়োগ পরীক্ষার গুরুত্বপূর্ণ ইডিয়ম ও ফ্রেজ ব্যাচে ব্যাচে অনুশীলন করুন — অর্থ, উদাহরণ ও পরীক্ষার ট্যাগসহ।',
  alternates: buildCanonicalAlternates('/english/idioms'),
};

export default function EnglishIdiomsLayout({ children }: { children: ReactNode }) {
  return children;
}

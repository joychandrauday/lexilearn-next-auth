import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildCanonicalAlternates } from '../../lib/seo/metadata';

export const metadata: Metadata = {
  title: 'অনুবাদ অনুশীলন স্টুডিও',
  description:
    'বাংলা↔ইংরেজি অনুবাদ অনুশীলন: বাক্য ড্রিল ও সম্পাদকীয় প্যাসেজ অনুবাদ করে লিখিত পরীক্ষার প্রস্তুতি।',
  alternates: buildCanonicalAlternates('/translation'),
  robots: { index: false, follow: false },
};

export default function TranslationLayout({ children }: { children: ReactNode }) {
  return children;
}

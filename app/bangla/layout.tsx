import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildCanonicalAlternates } from '../../lib/seo/metadata';

export const metadata: Metadata = {
  title: 'বাংলা প্রস্তুতি হাব — শব্দের উৎস, কারক, বাগধারা ও সমার্থক শব্দ',
  description:
    'বিসিএস ও সরকারি চাকরির বাংলা প্রস্তুতি এক জায়গায়: শব্দের উৎস, কারক, বাগধারা ও সমার্থক শব্দের অনুশীলন ও বিগত পরীক্ষার প্রশ্নকোষ।',
  alternates: buildCanonicalAlternates('/bangla'),
};

export default function BanglaLayout({ children }: { children: ReactNode }) {
  return children;
}

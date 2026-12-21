import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildCanonicalAlternates } from '../../lib/seo/metadata';

export const metadata: Metadata = {
  title: 'বিসিএস প্রিলিমিনারি-স্টাইল প্র্যাকটিস মক টেস্ট',
  description:
    'গণিত, ইংরেজি, ICT ও অ্যানালিটিক্যালের ৫০টি প্রশ্নের প্র্যাকটিস মক — ৫০ মিনিটের সময় ও নেগেটিভ মার্কিংসহ আসল পরীক্ষার আবহে অনুশীলন।',
  alternates: buildCanonicalAlternates('/mock-test'),
};

export default function MockTestLayout({ children }: { children: ReactNode }) {
  return children;
}

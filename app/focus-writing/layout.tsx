import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildCanonicalAlternates } from '../../lib/seo/metadata';

export const metadata: Metadata = {
  title: 'ব্যাংক ফোকাস রাইটিং ও ডেটা ভল্ট — লিখিত পরীক্ষার টপিক ব্যাংক',
  description:
    'শীর্ষ ৩৮টি ফোকাস রাইটিং টপিকের মূল রচনা পড়ুন, অর্থনৈতিক উপাত্ত মুখস্থ করুন এবং ১৫ মিনিটের রিয়েল-টাইম সিমুলেটরে AI ফিডব্যাক নিন।',
  alternates: buildCanonicalAlternates('/focus-writing'),
};

export default function FocusWritingLayout({ children }: { children: ReactNode }) {
  return children;
}

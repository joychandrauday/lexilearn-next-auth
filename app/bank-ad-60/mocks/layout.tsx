import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildCanonicalAlternates } from '../../../lib/seo/metadata';

export const metadata: Metadata = {
  title: 'বাংলাদেশ ব্যাংক AD মক টেস্ট লগ ও স্কোর ট্র্যাকার',
  description: 'প্রতিটি মক টেস্টের স্কোর, নির্ভুলতা ও বিষয়ভিত্তিক ফলাফল লগ করে নিজের অগ্রগতি দেখুন।',
  alternates: buildCanonicalAlternates('/bank-ad-60/mocks'),
  robots: { index: false, follow: false },
};

export default function BankAdMocksLayout({ children }: { children: ReactNode }) {
  return children;
}

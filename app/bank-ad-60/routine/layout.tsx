import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildCanonicalAlternates } from '../../../lib/seo/metadata';

export const metadata: Metadata = {
  title: 'বাংলাদেশ ব্যাংক AD ৬০ দিনের রুটিন ও স্টাডি টাইমার',
  description:
    '৬০ দিনের নির্ধারিত স্টাডি ব্লক অনুযায়ী দৈনিক রুটিন, টাইমার ও সম্পন্ন ব্লকের অগ্রগতি ট্র্যাক করুন।',
  alternates: buildCanonicalAlternates('/bank-ad-60/routine'),
  robots: { index: false, follow: false },
};

export default function BankAdRoutineLayout({ children }: { children: ReactNode }) {
  return children;
}

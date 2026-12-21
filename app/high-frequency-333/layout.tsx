import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'ব্যারন ৩৩৩ ভোকাবুলারি মডিউল',
  description:
    'বারন ৩৩৩ হাই-ফ্রিকোয়েন্সি শব্দের ব্যাচভিত্তিক রিভিশন, ফ্ল্যাশকার্ড ও মাস্টার্ড হিস্টোরি (লগইন প্রয়োজন)।',
  alternates: {
    canonical: 'https://growwithowl.com/high-frequency-333',
    languages: { 'bn-BD': 'https://growwithowl.com/high-frequency-333', bn: 'https://growwithowl.com/high-frequency-333' },
  },
  robots: { index: false, follow: false },
};

export default function HF333Layout({ children }: { children: ReactNode }) {
  return children;
}

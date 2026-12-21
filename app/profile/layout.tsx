import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'আমার প্রোফাইল',
  description: 'আপনার প্রোফাইল, লক্ষ্য পরীক্ষা, প্রস্তুতির ধাপ ও অগ্রগতির সারসংক্ষেপ এক জায়গায়।',
  alternates: {
    canonical: 'https://growwithowl.com/profile',
    languages: { 'bn-BD': 'https://growwithowl.com/profile', bn: 'https://growwithowl.com/profile' },
  },
  robots: { index: false, follow: false },
};

export default function ProfileLayout({ children }: { children: ReactNode }) {
  return children;
}

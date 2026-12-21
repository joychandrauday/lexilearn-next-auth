import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'পরীক্ষার আগের রাতের রিভিশন শিট',
  description:
    'পরীক্ষার আগের রাতে দুর্বল টপিক, ভুল প্রশ্ন ও বুকমার্ক করা শব্দসমূহ এক নজরে রিভিশন করুন এবং প্রিন্ট/PDF নিন।',
  alternates: {
    canonical: 'https://growwithowl.com/panic-sheet',
    languages: { 'bn-BD': 'https://growwithowl.com/panic-sheet', bn: 'https://growwithowl.com/panic-sheet' },
  },
  robots: { index: false, follow: false },
};

export default function PanicSheetLayout({ children }: { children: ReactNode }) {
  return children;
}

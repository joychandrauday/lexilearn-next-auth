import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'বাংলা বাগধারা কোষ অর্থসহ',
  description:
    'বিসিএস, ব্যাংক ও সরকারি চাকরির বিগত পরীক্ষার বাংলা বাগধারা: অর্থ, উদাহরণ, ফ্ল্যাশকার্ড ও কুইজসহ প্রস্তুতি।',
  alternates: {
    canonical: 'https://growwithowl.com/bangla/baghdhara',
    languages: { 'bn-BD': 'https://growwithowl.com/bangla/baghdhara', bn: 'https://growwithowl.com/bangla/baghdhara' },
  },
  openGraph: {
    title: 'বাংলা বাগধারা কোষ অর্থসহ',
    description:
      'বিসিএস, ব্যাংক ও সরকারি চাকরির বিগত পরীক্ষার বাংলা বাগধারা: অর্থ, উদাহরণ, ফ্ল্যাশকার্ড ও কুইজ।',
    url: 'https://growwithowl.com/bangla/baghdhara',
    type: 'website',
  },
};

export default function BaghdharaLayout({ children }: { children: ReactNode }) {
  return children;
}

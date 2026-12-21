import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'প্রস্তুতি নোটবুক ও রিভিশন ভল্ট',
  description:
    'শব্দ, গ্রামার নিয়ম, টপিক নোট ও স্মৃতিসূত্র এক জায়গায় সেভ করুন, ঝালাই করুন এবং পরীক্ষার আগে প্রিন্ট শিটে নিয়ে যান।',
  alternates: {
    canonical: 'https://growwithowl.com/notebook',
    languages: { 'bn-BD': 'https://growwithowl.com/notebook', bn: 'https://growwithowl.com/notebook' },
  },
  robots: { index: false, follow: false },
  openGraph: {
    title: 'প্রস্তুতি নোটবুক ও রিভিশন ভল্ট',
    description:
      'শব্দ, গ্রামার নিয়ম, টপিক নোট ও স্মৃতিসূত্র এক জায়গায় সেভ ও রিভিশন করুন।',
    url: 'https://growwithowl.com/notebook',
    type: 'website',
  },
};

export default function NotebookLayout({ children }: { children: ReactNode }) {
  return children;
}

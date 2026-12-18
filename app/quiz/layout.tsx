import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'বিগত বছরের মডেল টেস্ট কুইজ',
  description:
    'বিগত বিসিএস ও ব্যাংক পরীক্ষার প্রশ্নে মডেল টেস্ট দিন, তাৎক্ষণিক ব্যাখ্যা দেখুন এবং ভুল প্রশ্নগুলো স্বয়ংক্রিয়ভাবে ভুলের খাতায় জমা রাখুন।',
  alternates: {
    canonical: 'https://growwithowl.com/quiz',
    languages: { 'bn-BD': 'https://growwithowl.com/quiz', bn: 'https://growwithowl.com/quiz' },
  },
  openGraph: {
    title: 'বিগত বছরের মডেল টেস্ট কুইজ',
    description:
      'বিগত বিসিএস ও ব্যাংক পরীক্ষার প্রশ্নে মডেল টেস্ট দিন, ব্যাখ্যা দেখুন এবং ভুল প্রশ্নগুলো ভুলের খাতায় জমা রাখুন।',
    url: 'https://growwithowl.com/quiz',
    type: 'website',
  },
};

export default function QuizLayout({ children }: { children: ReactNode }) {
  return children;
}

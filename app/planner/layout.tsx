import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'স্টাডি প্ল্যানার ও ফোকাস টাইমার',
  description:
    'দৈনিক পড়ার রুটিন, সিলেবাস ট্র্যাকিং, পোমোডোরো ফোকাস টাইমার ও ৭ দিনের ধারাবাহিকতা এক জায়গায়।',
  alternates: {
    canonical: 'https://growwithowl.com/planner',
    languages: { 'bn-BD': 'https://growwithowl.com/planner', bn: 'https://growwithowl.com/planner' },
  },
  robots: { index: false, follow: false },
  openGraph: {
    title: 'স্টাডি প্ল্যানার ও ফোকাস টাইমার',
    description:
      'দৈনিক পড়ার রুটিন, সিলেবাস ট্র্যাকিং, পোমোডোরো ফোকাস টাইমার ও ৭ দিনের ধারাবাহিকতা এক জায়গায়।',
    url: 'https://growwithowl.com/planner',
    type: 'website',
  },
};

export default function PlannerLayout({ children }: { children: ReactNode }) {
  return children;
}

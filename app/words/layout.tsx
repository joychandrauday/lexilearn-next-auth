import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'ইংরেজি ভোকাবুলারি ও বিগত পরীক্ষার শব্দভাণ্ডার',
  description:
    'বিসিএস ও ব্যাংক পরীক্ষার ইংরেজি শব্দভাণ্ডার: অর্থ, বাংলা অর্থ, সমার্থক-বিপরীত শব্দ, বারন ৩৩৩ ডেক, পরীক্ষার ট্যাগ ও ব্যক্তিগত সংরক্ষিত শব্দ।',
  alternates: {
    canonical: 'https://growwithowl.com/words',
    languages: { 'bn-BD': 'https://growwithowl.com/words', bn: 'https://growwithowl.com/words' },
  },
  openGraph: {
    title: 'ইংরেজি ভোকাবুলারি ও বিগত পরীক্ষার শব্দভাণ্ডার',
    description:
      'বিসিএস ও ব্যাংক পরীক্ষার ইংরেজি শব্দভাণ্ডার: অর্থ, বাংলা অর্থ, সমার্থক-বিপরীত শব্দ, বারন ৩৩৩ ডেক ও পরীক্ষার ট্যাগ।',
    url: 'https://growwithowl.com/words',
    type: 'website',
  },
};

export default function WordsLayout({ children }: { children: ReactNode }) {
  return children;
}

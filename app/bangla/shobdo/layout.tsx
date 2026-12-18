import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'বাংলা শব্দের উৎস ও ব্যুৎপত্তি',
  description:
    'পর্তুগিজ, আরবি, ফারসি, তুর্কি, ওলন্দাজ, ফরাসি, তৎসম ও তদ্ভব শব্দের উৎস: বাংলা শব্দকোষ ও বিগত বিসিএস-ব্যাংক প্রশ্নকোষ।',
  alternates: {
    canonical: 'https://growwithowl.com/bangla/shobdo',
    languages: { 'bn-BD': 'https://growwithowl.com/bangla/shobdo', bn: 'https://growwithowl.com/bangla/shobdo' },
  },
  openGraph: {
    title: 'বাংলা শব্দের উৎস ও ব্যুৎপত্তি',
    description:
      'পর্তুগিজ, আরবি, ফারসি, তুর্কি, ওলন্দাজ, ফরাসি, তৎসম ও তদ্ভব শব্দের উৎস ও বিগত পরীক্ষার প্রশ্নকোষ।',
    url: 'https://growwithowl.com/bangla/shobdo',
    type: 'website',
  },
};

export default function ShobdoLayout({ children }: { children: ReactNode }) {
  return children;
}

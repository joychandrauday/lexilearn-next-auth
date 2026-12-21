import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'লগইন ও রেজিস্ট্রেশন',
  description:
    'OwlPrep-এ ফ্রি অ্যাকাউন্টে লগইন বা রেজিস্ট্রেশন করে আপনার স্কোর, স্ট্রিক, নোটবুক ও ভুলের খাতা সংরক্ষণ করুন।',
  alternates: {
    canonical: '/login',
    languages: { 'bn-BD': '/login', bn: '/login' },
  },
  robots: { index: false, follow: false },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}

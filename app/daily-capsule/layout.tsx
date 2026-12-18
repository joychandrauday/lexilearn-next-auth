import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'ডেইলি এক্সাম ক্যাপসুল — ৫ ভোকাব + ৫ কুইজ',
  description:
    'প্রতিদিনের ৫টি সম্পাদকীয় ভোকাবুলারি, ৫টি বিসিএস ও ব্যাংক স্ট্যান্ডার্ড MCQ এবং ৫টি র‍্যাপিড ফ্যাক্টস নিয়ে দৈনিক প্রস্তুতি ক্যাপসুল।',
  alternates: {
    canonical: '/daily-capsule',
    languages: { 'bn-BD': '/daily-capsule', bn: '/daily-capsule' },
  },
};

export default function DailyCapsuleLayout({ children }: { children: React.ReactNode }) {
  return children;
}

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'বিগত বছরের প্রশ্নব্যাংক ও রিপিট ইনডেক্স',
  description:
    'বিসিএস, ব্যাংক, প্রাইমারি ও এনটিআরসিএর বিগত বছরের প্রশ্ন — টপিক, পরীক্ষা ও সাল অনুযায়ী ফিল্টার করে প্র্যাকটিস করুন, আসল পরীক্ষার ট্যাগসহ।',
  alternates: { canonical: 'https://growwithowl.com/question-bank' },
};

export default function QuestionBankLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

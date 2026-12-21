import React from 'react';
import type { Metadata } from 'next';
import BankAdNav from '@/components/bank-ad/BankAdNav';
import { buildCanonicalAlternates } from '@/lib/seo/metadata';

export const metadata: Metadata = {
  title: 'বাংলাদেশ ব্যাংক AD ৬০ দিনের স্টাডি প্ল্যান ও ট্র্যাকার',
  description:
    'বাংলাদেশ ব্যাংক সহকারী পরিচালক (AD) পরীক্ষার ২৪০টি নির্ধারিত স্টাডি ব্লক, ১৪০টি টপিক সিলেবাস, ২৫টি মক টেস্ট এবং মিসটেক ভল্ট সমন্বিত ইন্টারেক্টিভ প্রস্তুতি ড্যাশবোর্ড।',
  alternates: buildCanonicalAlternates('/bank-ad-60'),
};

export default function BankAdLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white text-ink flex flex-col selection:bg-primary selection:text-white">
      <BankAdNav />
      <div className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 pb-24 md:pb-8">
        {children}
      </div>
    </div>
  );
}

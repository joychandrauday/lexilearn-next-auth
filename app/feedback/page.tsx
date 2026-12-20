import type { Metadata } from 'next';
import { Suspense } from 'react';
import FeedbackClient from './FeedbackClient';

export const metadata: Metadata = {
  title: 'ফিডব্যাক ও ফিচার অনুরোধ',
  description:
    'OwlPrep-এ নতুন ফিচার, রিসোর্স, বাগ বা অন্য কিছু জানান। প্রতিটি অনুরোধের স্ট্যাটাস ও অ্যাডমিনের উত্তর এক জায়গায় দেখুন।',
  alternates: { canonical: 'https://growwithowl.com/feedback' },
};

export default function FeedbackPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <header className="mb-6">
        <h1 className="m-0 text-2xl font-black text-slate-900">ফিডব্যাক ও ফিচার অনুরোধ</h1>
        <p className="m-0 mt-1.5 text-sm leading-relaxed text-slate-600">
          নতুন ফিচার, রিসোর্স, বাগ বা অন্য কিছু জানান। প্রতিটি অনুরোধের স্ট্যাটাস এখানেই দেখতে পাবেন।
        </p>
      </header>
      <Suspense
        fallback={
          <div className="space-y-3" aria-busy="true">
            <div className="h-32 animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-16 animate-pulse rounded-2xl bg-slate-100" />
          </div>
        }
      >
        <FeedbackClient />
      </Suspense>
    </div>
  );
}

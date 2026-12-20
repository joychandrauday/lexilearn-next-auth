'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';

function UnsubscribeContent() {
  const token = useSearchParams().get('token') || '';
  const [state, setState] = useState<'idle' | 'working' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const confirm = async () => {
    setState('working');
    try {
      const res = await fetch('/api/newsletter/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || 'আনসাবস্ক্রাইব করা যায়নি');
      setMessage(`${json.email} নিউজলেটার থেকে সরানো হয়েছে।`);
      setState('done');
    } catch (e: any) {
      setMessage(e.message);
      setState('error');
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-20">
      <div className="rounded-3xl border border-[#E7DFD0] bg-white p-8 text-center">
        <h1 className="m-0 text-xl font-black text-slate-900">নিউজলেটার আনসাবস্ক্রাইব</h1>
        {!token ? (
          <p className="mt-2 text-sm text-slate-600">লিংকটি অসম্পূর্ণ — ইমেইলের বোতামটি আবার চাপুন।</p>
        ) : state === 'done' ? (
          <p className="mt-2 text-sm text-emerald-800">{message}</p>
        ) : (
          <>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              আপনি কি নিউজলেটার আর পেতে চান না? নিচের বোতামে চাপ দিলেই বন্ধ হয়ে যাবে।
            </p>
            {state === 'error' && <p className="mt-2 text-sm text-rose-700">{message}</p>}
            <button
              type="button"
              onClick={confirm}
              disabled={state === 'working'}
              className="mt-4 rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              {state === 'working' ? 'সরানো হচ্ছে…' : 'হ্যাঁ, আনসাবস্ক্রাইব করুন'}
            </button>
          </>
        )}
        <p className="mt-5 text-[11px] text-slate-400">
          ভুলে গেলে <Link href="/" className="underline">হোমপেজে</Link> ফিরে যান।
        </p>
      </div>
    </div>
  );
}

export default function UnsubscribePage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md px-4 py-20"><div className="h-40 animate-pulse rounded-3xl bg-slate-100" /></div>}>
      <UnsubscribeContent />
    </Suspense>
  );
}

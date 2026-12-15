'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

/** "দুর্বল টপিক থেকে টেস্ট" — generates a 25-question set from weakest topics. */
export default function WeakTestButton({ className = '' }: { className?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const start = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/tests/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ level: 'weak' }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        toast.error(json?.error || 'টেস্ট তৈরি করা যায়নি — আগে কিছু টেস্ট দাও');
        return;
      }
      router.push(`/tests/${json.slug}`);
    } catch {
      toast.error('টেস্ট তৈরি করা যায়নি — আবার চেষ্টা করো');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={start}
      disabled={loading}
      className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-bold px-4 py-2.5 disabled:opacity-60 ${className}`}
    >
      {loading ? 'তৈরি হচ্ছে…' : 'দুর্বল টপিক থেকে টেস্ট দাও (২৫ প্রশ্ন)'}
    </button>
  );
}

'use client';

import { useState } from 'react';

/** Footer newsletter opt-in. Posts to /api/newsletter/subscribe. */
export default function NewsletterSignup() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes('@')) return;
    setState('sending');
    try {
      const res = await fetch('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, source: 'footer' }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || 'সাবস্ক্রাইব করা যায়নি');
      setState('done');
      setMessage('ধন্যবাদ! নিউজলেটার সাবস্ক্রাইব হয়েছে।');
      setEmail('');
    } catch (err: any) {
      setState('error');
      setMessage(err.message);
    }
  };

  return (
    <form onSubmit={submit} className="mt-4 max-w-xs">
      <label htmlFor="footer-newsletter" className="block text-[11px] font-black text-gray-700">
        নতুন নোট ও আপডেট ইমেইলে পান
      </label>
      <div className="mt-1.5 flex gap-1.5">
        <input
          id="footer-newsletter"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@example.com"
          className="min-w-0 flex-1 rounded-xl border border-gray-300 px-3 py-1.5 text-xs text-gray-800 focus:border-emerald-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={state === 'sending' || !email.trim()}
          className="rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
        >
          {state === 'sending' ? '…' : 'সাবস্ক্রাইব'}
        </button>
      </div>
      {message && (
        <p className={`m-0 mt-1 text-[10px] font-semibold ${state === 'done' ? 'text-emerald-700' : 'text-rose-600'}`}>
          {message}
        </p>
      )}
    </form>
  );
}

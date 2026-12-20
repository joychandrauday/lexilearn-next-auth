'use client';

import { useState } from 'react';
import { Mail } from 'lucide-react';

/** Newsletter opt-in used in the footer top band. */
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
    <form onSubmit={submit} className="w-full">
      <label htmlFor="footer-newsletter" className="sr-only">
        নিউজলেটারের জন্য আপনার ইমেইল
      </label>
      <div className="flex items-center gap-1.5 rounded-2xl border border-[#D9C9A3] bg-white p-1.5 shadow-sm transition focus-within:border-[#0F766E] focus-within:ring-2 focus-within:ring-[#0F766E]/10">
        <Mail className="ml-2 h-4 w-4 shrink-0 text-[#0F766E]" aria-hidden="true" />
        <input
          id="footer-newsletter"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@example.com"
          autoComplete="email"
          className="min-w-0 flex-1 border-0 bg-transparent px-1 py-2 text-sm text-gray-800 outline-none placeholder:text-gray-400"
        />
        <button
          type="submit"
          disabled={state === 'sending' || !email.trim()}
          className="shrink-0 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-black text-white transition hover:bg-[#115E59] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {state === 'sending' ? '…' : 'সাবস্ক্রাইব'}
        </button>
      </div>
      {message && (
        <p
          role="status"
          className={`m-0 mt-1.5 text-[11px] font-semibold ${state === 'done' ? 'text-emerald-700' : 'text-rose-600'}`}
        >
          {message}
        </p>
      )}
    </form>
  );
}

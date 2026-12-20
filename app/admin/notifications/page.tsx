'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';

const SEGMENTS = [
  { value: 'bcs', label: 'বিসিএস' },
  { value: 'bank', label: 'ব্যাংক' },
  { value: 'primary', label: 'প্রাইমারি' },
  { value: 'ntrca', label: 'এনটিআরসিএ' },
  { value: 'other', label: 'অন্যান্য' },
];

const bnDate = (v: string) =>
  new Intl.DateTimeFormat('bn-BD', { timeZone: 'Asia/Dhaka', dateStyle: 'short', timeStyle: 'short' }).format(new Date(v));

interface Template { key: string; label: string; title: string; body: string; emailSubject: string }

export default function AdminNotificationsPage() {
  const [mode, setMode] = useState<'single' | 'segment' | 'broadcast'>('single');
  const [email, setEmail] = useState('');
  const [segment, setSegment] = useState('bcs');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [link, setLink] = useState('/notifications');
  const [sendEmail, setSendEmail] = useState(true);
  const [emailSubject, setEmailSubject] = useState('');
  const [sending, setSending] = useState(false);
  const [lastResult, setLastResult] = useState<any>(null);

  const [templates, setTemplates] = useState<Template[]>([]);
  const [recent, setRecent] = useState<any[]>([]);
  const [recentEmails, setRecentEmails] = useState<any[]>([]);
  const [counts, setCounts] = useState({ total: 0, unreadTotal: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'app' | 'email'>('app');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/notifications');
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message || json?.error || 'লোড করা যায়নি');
      setTemplates(json.data?.templates || []);
      setRecent(json.data?.recent || []);
      setRecentEmails(json.data?.recentEmails || []);
      setCounts(json.data?.counts || { total: 0, unreadTotal: 0 });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const applyTemplate = (key: string) => {
    const t = templates.find((x) => x.key === key);
    if (!t) return;
    setTitle(t.title);
    setBody(t.body);
    setEmailSubject(t.emailSubject);
  };

  const send = async () => {
    if (!title.trim()) {
      toast.error('শিরোনাম দিন');
      return;
    }
    if (mode === 'single' && !email.includes('@')) {
      toast.error('সঠিক ইমেইল দিন');
      return;
    }
    setSending(true);
    try {
      const res = await fetch('/api/admin/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, email, segment, title, body, link, sendEmail, emailSubject }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message || json?.error || 'পাঠানো যায়নি');
      setLastResult(json.data);
      toast.success('প্রেরণ সম্পন্ন — ফলাফল নিচে দেখুন');
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="m-0 text-2xl font-black text-slate-900">নোটিফিকেশন পাঠান</h1>
        <p className="m-0 mt-1 text-sm text-slate-500">
          ইন-অ্যাপ বেল + ইমেইল। {loading ? 'লোড হচ্ছে…' : `মোট ইন-অ্যাপ নোটিফিকেশন ${counts.total}টি, অপঠিত ${counts.unreadTotal}টি।`}
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
        <section className="rounded-3xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap gap-2">
            {([
              ['single', 'একজনকে'],
              ['segment', 'সেগমেন্ট'],
              ['broadcast', 'সবাইকে'],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setMode(value)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${
                  mode === value ? 'border-[#0F766E] bg-[#0F766E] text-white' : 'border-slate-300 bg-white text-slate-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {mode === 'single' && (
            <label className="mt-3 block text-[11px] font-black text-slate-600">
              প্রাপকের ইমেইল
              <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </label>
          )}
          {mode === 'segment' && (
            <label className="mt-3 block text-[11px] font-black text-slate-600">
              সেগমেন্ট
              <select value={segment} onChange={(e) => setSegment(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                {SEGMENTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </label>
          )}
          {mode === 'broadcast' && (
            <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900">
              সব নিবন্ধিত ইউজার ও সক্রিয় নিউজলেটার গ্রাহককে যাবে। ইমেইল সর্বোচ্চ ২০০ জনকে প্রতি প্রেরণে।
            </p>
          )}

          <label className="mt-3 block text-[11px] font-black text-slate-600">
            টেমপ্লেট
            <select onChange={(e) => applyTemplate(e.target.value)} defaultValue="" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="">নিজে লিখব</option>
              {templates.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select>
          </label>

          <label className="mt-3 block text-[11px] font-black text-slate-600">
            শিরোনাম
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </label>
          <label className="mt-3 block text-[11px] font-black text-slate-600">
            বার্তা
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} maxLength={2000} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </label>
          <label className="mt-3 block text-[11px] font-black text-slate-600">
            লিংক (ঐচ্ছিক)
            <input value={link} onChange={(e) => setLink(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </label>

          <label className="mt-3 flex items-center gap-2 text-xs font-bold text-slate-700">
            <input type="checkbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} className="accent-[#0F766E]" />
            ইমেইলও পাঠান
          </label>
          {sendEmail && (
            <label className="mt-2 block text-[11px] font-black text-slate-600">
              ইমেইলের বিষয়
              <input value={emailSubject} onChange={(e) => setEmailSubject(e.target.value)} placeholder={title || 'ইমেইলের বিষয়'} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </label>
          )}

          <button type="button" onClick={send} disabled={sending} className="mt-4 w-full rounded-xl bg-[#0F766E] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
            {sending ? 'পাঠানো হচ্ছে…' : 'পাঠান'}
          </button>

          {lastResult && (
            <div className="mt-4 rounded-xl border border-[#D9C9A3] bg-[#FBF7EF] p-3 text-[11px] text-slate-700">
              <p className="m-0 font-black">শেষ প্রেরণের ফলাফল</p>
              <p className="m-0 mt-1">ইন-অ্যাপ: {lastResult.inApp} · ইমেইল প্রার্থী: {lastResult.mailRecipients}</p>
              <p className="m-0">ইমেইল: পাঠানো {lastResult.emailStats?.sent || 0} · স্কিপ {lastResult.emailStats?.skipped || 0} · কিউ {lastResult.emailStats?.queued || 0} · ব্যর্থ {lastResult.emailStats?.failed || 0}</p>
              {(lastResult.emailStats?.skipped || 0) > 0 && (
                <p className="m-0 mt-1 text-amber-800">ইমেইল প্রোভাইডার কনফিগার নেই — RESEND_API_KEY ও MAIL_FROM দরকার।</p>
              )}
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex gap-2">
            <button type="button" onClick={() => setTab('app')} className={`rounded-xl px-3 py-1.5 text-xs font-bold ${tab === 'app' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>ইন-অ্যাপ</button>
            <button type="button" onClick={() => setTab('email')} className={`rounded-xl px-3 py-1.5 text-xs font-bold ${tab === 'email' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>ইমেইল লগ</button>
            <button type="button" onClick={load} className="ml-auto text-xs font-bold text-[#0F766E]">রিফ্রেশ</button>
          </div>

          {loading && <div className="h-40 animate-pulse rounded-xl bg-slate-100" />}
          {!loading && error && <p className="text-sm text-rose-700">{error}</p>}

          {!loading && !error && tab === 'app' && (
            <ul className="m-0 max-h-[560px] list-none space-y-2 overflow-y-auto p-0">
              {recent.length === 0 && <li className="text-sm text-slate-400">কোনো নোটিফিকেশন নেই</li>}
              {recent.map((n) => (
                <li key={n._id} className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-slate-800">{n.title}</strong>
                    <span className={`rounded-full px-2 py-0.5 text-[9px] font-black ${n.readAt ? 'bg-slate-200 text-slate-600' : 'bg-amber-100 text-amber-800'}`}>{n.readAt ? 'পঠিত' : 'অপঠিত'}</span>
                  </div>
                  <div className="mt-0.5 text-slate-500">{n.recipientEmail} · {bnDate(n.createdAt)}</div>
                </li>
              ))}
            </ul>
          )}

          {!loading && !error && tab === 'email' && (
            <ul className="m-0 max-h-[560px] list-none space-y-2 overflow-y-auto p-0">
              {recentEmails.length === 0 && <li className="text-sm text-slate-400">কোনো ইমেইল লগ নেই</li>}
              {recentEmails.map((e) => (
                <li key={e._id} className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="truncate text-slate-800">{e.subject}</strong>
                    <span className={`rounded-full px-2 py-0.5 text-[9px] font-black ${
                      e.status === 'sent' ? 'bg-emerald-100 text-emerald-800' : e.status === 'failed' ? 'bg-rose-100 text-rose-800' : 'bg-slate-200 text-slate-600'
                    }`}>{e.status}</span>
                  </div>
                  <div className="mt-0.5 text-slate-500">{e.to} · {e.provider || 'none'} · {bnDate(e.createdAt)}</div>
                  {e.error && <div className="mt-0.5 text-rose-600">{e.error}</div>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

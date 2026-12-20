'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';

const EMPTY = {
  word: '',
  bangla: '',
  meaning: '',
  partOfSpeech: '',
  exam: 'bcs',
  examTags: '',
  mnemonic: '',
  example: '',
  synonyms: '',
  antonyms: '',
  verificationScore: 95,
};

export default function AdminWordsPage() {
  const [form, setForm] = useState<any>({ ...EMPTY });
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/words?q=${encodeURIComponent(q)}&page=${page}&limit=20`);
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message || json?.error || 'লোড করা যায়নি');
      setItems(json.data?.items || []);
      setPagination(json.data?.pagination || { page: 1, total: 0, totalPages: 1 });
    } catch (e: any) {
      setItems([]);
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [q, page]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/words', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message || json?.error || 'সেভ হয়নি');
      toast.success(`"${form.word}" যোগ হয়েছে`);
      setForm({ ...EMPTY });
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const field = (key: string, label: string, long = false, placeholder = '') => (
    <label className="block text-[11px] font-black text-slate-600">
      {label}
      {long ? (
        <textarea rows={2} value={form[key]} onChange={(e) => setForm((p: any) => ({ ...p, [key]: e.target.value }))} placeholder={placeholder} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-normal" />
      ) : (
        <input value={form[key]} onChange={(e) => setForm((p: any) => ({ ...p, [key]: e.target.value }))} placeholder={placeholder} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-normal" />
      )}
    </label>
  );

  return (
    <div className="space-y-5">
      <header>
        <h1 className="m-0 text-2xl font-black text-slate-900">শব্দ যোগ করুন</h1>
        <p className="m-0 mt-1 text-sm text-slate-500">
          {loading ? 'লোড হচ্ছে…' : `মোট শব্দ ${pagination.total}টি।`}
        </p>
      </header>

      <div className="grid gap-5 xl:grid-cols-[.9fr_1.1fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="space-y-2">
            {field('word', 'ইংরেজি শব্দ *', false, 'abate')}
            {field('bangla', 'বাংলা অর্থ *', false, 'কমিয়ে দেওয়া')}
            {field('meaning', 'ইংরেজি অর্থ/সংজ্ঞা', true)}
            {field('partOfSpeech', 'পদ', false, 'verb')}
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-[11px] font-black text-slate-600">পরীক্ষা
                <select value={form.exam} onChange={(e) => setForm((p: any) => ({ ...p, exam: e.target.value }))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs">
                  <option value="bcs">বিসিএস</option><option value="bank">ব্যাংক</option><option value="primary">প্রাইমারি</option><option value="ntrca">এনটিআরসিএ</option><option value="others">অন্যান্য</option>
                </select>
              </label>
              <label className="block text-[11px] font-black text-slate-600">ভেরিফিকেশন স্কোর
                <input type="number" min={0} max={100} value={form.verificationScore} onChange={(e) => setForm((p: any) => ({ ...p, verificationScore: Number(e.target.value) }))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
              </label>
            </div>
            {field('examTags', 'পরীক্ষার ট্যাগ (কমা দিয়ে)', false, 'BCS, Bank AD')}
            {field('mnemonic', 'মনে রাখার ট্রিক', true)}
            {field('example', 'উদাহরণ বাক্য', true)}
            {field('synonyms', 'সমার্থক শব্দ (কমা দিয়ে)')}
            {field('antonyms', 'বিপরীত শব্দ (কমা দিয়ে)')}
          </div>
          <button type="button" onClick={save} disabled={saving || !form.word.trim() || !form.bangla.trim()} className="mt-3 rounded-xl bg-[#0F766E] px-5 py-2 text-xs font-bold text-white disabled:opacity-50">
            {saving ? 'সেভ হচ্ছে…' : 'শব্দ সেভ করুন'}
          </button>
        </section>

        <section className="space-y-3">
          <div className="flex gap-2 rounded-2xl border border-slate-200 bg-white p-3">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="শব্দ / অর্থ খুঁজুন…" className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs" />
            <button type="button" onClick={load} className="rounded-xl bg-slate-900 px-4 py-1.5 text-xs font-bold text-white">খুঁজুন</button>
          </div>

          {loading && <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />)}</div>}
          {!loading && error && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>}
          {!loading && !error && items.length === 0 && <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">কোনো শব্দ নেই</div>}
          {!loading && !error && items.map((w) => (
            <article key={w._id} className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="m-0 text-xs font-black capitalize text-slate-800">{w.word} <span className="font-normal text-slate-400">({w.partOfSpeech || '—'})</span></p>
                  <p className="m-0 mt-0.5 text-[11px] text-slate-500">{w.bangla} {w.meaning ? `· ${w.meaning}` : ''}</p>
                </div>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-black text-emerald-700">{w.verificationScore}%</span>
              </div>
            </article>
          ))}

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 text-xs">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-bold disabled:opacity-40">আগের</button>
              <span className="text-slate-500">{page} / {pagination.totalPages}</span>
              <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-bold disabled:opacity-40">পরের</button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

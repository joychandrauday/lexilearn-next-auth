'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';

type Kind = 'idiom' | 'gk';

const EMPTY = {
  idiom: { idiom: '', meaning: '', banglaMeaning: '', example: '', difficulty: 'medium', exam: 'bank' },
  gk: {
    indicatorKey: '',
    titleEn: '',
    titleBn: '',
    benchmarkData: '',
    benchmarkDataBn: '',
    timeframe: '',
    source: '',
    category: 'BANKING',
    examRelevance: 'HIGH',
    examTipBn: '',
  },
};

const GK_CATEGORIES = ['BANKING', 'MACROECONOMY', 'EXTERNAL_SECTOR', 'FISCAL_POLICY', 'FINTECH', 'AGRI_CLIMATE', 'LABOR_DEMOGRAPHY'];

export default function AdminLanguagePage() {
  const [kind, setKind] = useState<Kind>('idiom');
  const [items, setItems] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editor, setEditor] = useState<any>({ ...EMPTY.idiom, id: '' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ kind, q, page: String(page), limit: '20' });
      const res = await fetch(`/api/admin/language?${params}`);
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
  }, [kind, q, page]);

  useEffect(() => {
    load();
  }, [load]);

  const switchKind = (k: Kind) => {
    setKind(k);
    setPage(1);
    setEditor({ ...EMPTY[k], id: '' });
  };

  const edit = (item: any) => {
    if (kind === 'idiom') {
      setEditor({
        id: item._id,
        idiom: item.idiom || '',
        meaning: item.meaning || '',
        banglaMeaning: item.banglaMeaning || '',
        example: item.example || '',
        difficulty: item.difficulty || 'medium',
        exam: (item.exam || [])[0] || 'bank',
      });
    } else {
      setEditor({
        id: item._id,
        indicatorKey: item.indicatorKey || '',
        titleEn: item.titleEn || '',
        titleBn: item.titleBn || '',
        benchmarkData: item.benchmarkData || '',
        benchmarkDataBn: item.benchmarkDataBn || '',
        timeframe: item.timeframe || '',
        source: item.source || '',
        category: item.category || 'BANKING',
        examRelevance: item.examRelevance || 'HIGH',
        examTipBn: item.examTipBn || '',
      });
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      const payload = kind === 'idiom' ? { kind, ...editor, exam: [editor.exam] } : { kind, ...editor };
      const res = await fetch('/api/admin/language', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message || json?.error || 'সেভ হয়নি');
      toast.success('সেভ হয়েছে');
      setEditor({ ...EMPTY[kind], id: '' });
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm('সত্যিই মুছে ফেলবে?')) return;
    try {
      const res = await fetch(`/api/admin/language?kind=${kind}&id=${id}`, { method: 'DELETE' });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message || json?.error || 'মুছতে পারেনি');
      toast.success('মুছে ফেলা হয়েছে');
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const field = (key: string, label: string, long = false) => (
    <label className="block text-[11px] font-black text-slate-600">
      {label}
      {long ? (
        <textarea rows={2} value={editor[key] || ''} onChange={(e) => setEditor((p: any) => ({ ...p, [key]: e.target.value }))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-normal" />
      ) : (
        <input value={editor[key] || ''} onChange={(e) => setEditor((p: any) => ({ ...p, [key]: e.target.value }))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-normal" />
      )}
    </label>
  );

  return (
    <div className="space-y-5">
      <header>
        <h1 className="m-0 text-2xl font-black text-slate-900">বাগধারা / জিকে ম্যানেজমেন্ট</h1>
        <p className="m-0 mt-1 text-sm text-slate-500">
          ইংরেজি বাগধারা ও অর্থনৈতিক জিকে যোগ, এডিট ও ডিলিট করুন। {loading ? 'লোড হচ্ছে…' : `মোট ${pagination.total}টি।`}
        </p>
      </header>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => switchKind('idiom')} className={`rounded-xl px-4 py-2 text-xs font-bold ${kind === 'idiom' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>ইংরেজি বাগধারা</button>
        <button type="button" onClick={() => switchKind('gk')} className={`rounded-xl px-4 py-2 text-xs font-bold ${kind === 'gk' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>অর্থনৈতিক জিকে</button>
      </div>

      <div className="grid gap-5 xl:grid-cols-[.9fr_1.1fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="m-0 text-sm font-black text-slate-900">{editor.id ? 'এডিট' : 'নতুন যোগ করুন'}</h2>
          <div className="mt-3 space-y-2">
            {kind === 'idiom' ? (
              <>
                {field('idiom', 'বাগধারা')}
                {field('meaning', 'ইংরেজি অর্থ')}
                {field('banglaMeaning', 'বাংলা অর্থ')}
                {field('example', 'উদাহরণ', true)}
                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-[11px] font-black text-slate-600">কঠিনতা
                    <select value={editor.difficulty} onChange={(e) => setEditor((p: any) => ({ ...p, difficulty: e.target.value }))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs">
                      <option value="easy">সহজ</option><option value="medium">মাঝারি</option><option value="hard">কঠিন</option>
                    </select>
                  </label>
                  <label className="block text-[11px] font-black text-slate-600">পরীক্ষা
                    <select value={editor.exam} onChange={(e) => setEditor((p: any) => ({ ...p, exam: e.target.value }))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs">
                      <option value="bank">ব্যাংক</option><option value="bcs">বিসিএস</option><option value="primary">প্রাইমারি</option><option value="others">অন্যান্য</option>
                    </select>
                  </label>
                </div>
              </>
            ) : (
              <>
                {field('indicatorKey', 'ইন্ডিকেটর কী')}
                {field('titleBn', 'শিরোনাম (বাংলা)')}
                {field('titleEn', 'Title (English)')}
                {field('benchmarkDataBn', 'তথ্য (বাংলা)', true)}
                {field('benchmarkData', 'Data (English)', true)}
                {field('timeframe', 'সময়কাল')}
                {field('source', 'সূত্র')}
                {field('examTipBn', 'পরীক্ষার টিপস', true)}
                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-[11px] font-black text-slate-600">ক্যাটাগরি
                    <select value={editor.category} onChange={(e) => setEditor((p: any) => ({ ...p, category: e.target.value }))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs">
                      {GK_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </label>
                  <label className="block text-[11px] font-black text-slate-600">গুরুত্ব
                    <select value={editor.examRelevance} onChange={(e) => setEditor((p: any) => ({ ...p, examRelevance: e.target.value }))} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs">
                      <option value="CRITICAL_HIGH">CRITICAL_HIGH</option><option value="HIGH">HIGH</option><option value="MEDIUM">MEDIUM</option>
                    </select>
                  </label>
                </div>
              </>
            )}
          </div>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={save} disabled={saving} className="rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{saving ? 'সেভ হচ্ছে…' : 'সেভ করুন'}</button>
            {editor.id && <button type="button" onClick={() => setEditor({ ...EMPTY[kind], id: '' })} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-600">নতুন</button>}
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="খুঁজুন…" className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs" />
            <button type="button" onClick={load} className="rounded-xl bg-slate-900 px-4 py-1.5 text-xs font-bold text-white">খুঁজুন</button>
          </div>

          {loading && <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />)}</div>}
          {!loading && error && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>}
          {!loading && !error && items.length === 0 && <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">কোনো এন্ট্রি নেই</div>}

          {!loading && !error && items.map((item) => (
            <article key={item._id} className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="m-0 truncate text-xs font-black text-slate-800">{kind === 'idiom' ? item.idiom : item.titleBn}</p>
                  <p className="m-0 mt-0.5 line-clamp-2 text-[11px] text-slate-500">{kind === 'idiom' ? item.banglaMeaning : item.benchmarkDataBn}</p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button type="button" onClick={() => edit(item)} className="rounded-lg border border-slate-300 px-2 py-1 text-[10px] font-bold text-slate-600">এডিট</button>
                  <button type="button" onClick={() => remove(item._id)} className="rounded-lg border border-rose-300 px-2 py-1 text-[10px] font-bold text-rose-600">মুছুন</button>
                </div>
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

'use client';

import { Fragment, useCallback, useEffect, useState } from 'react';

const bnDate = (v: string) =>
  new Intl.DateTimeFormat('bn-BD', { timeZone: 'Asia/Dhaka', dateStyle: 'short', timeStyle: 'medium' }).format(new Date(v));

export default function AdminAuditPage() {
  const [items, setItems] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [actor, setActor] = useState('');
  const [endpoint, setEndpoint] = useState('');
  const [ok, setOk] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page), limit: '30', actor, endpoint, ok });
      const res = await fetch(`/api/admin/audit?${params}`);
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
  }, [page, actor, endpoint, ok]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="m-0 text-2xl font-black text-slate-900">অডিট লগ</h1>
        <p className="m-0 mt-1 text-sm text-slate-500">
          প্রতিটি অ্যাডমিন লেখা, কে করেছে ও কখন — {loading ? 'লোড হচ্ছে…' : `মোট ${pagination.total}টি এন্ট্রি।`}
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3">
        <input value={actor} onChange={(e) => setActor(e.target.value)} placeholder="অ্যাক্টর…" className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs" />
        <input value={endpoint} onChange={(e) => setEndpoint(e.target.value)} placeholder="/api/admin/…" className="min-w-[200px] flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs" />
        <select value={ok} onChange={(e) => setOk(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs">
          <option value="">সব ফলাফল</option>
          <option value="true">সফল</option>
          <option value="false">ব্যর্থ</option>
        </select>
        <button type="button" onClick={load} className="rounded-xl bg-slate-900 px-4 py-1.5 text-xs font-bold text-white">ফিল্টার</button>
      </div>

      {loading && <div className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-10 animate-pulse rounded-xl bg-slate-100" />)}</div>}
      {!loading && error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error} <button onClick={load} className="font-bold underline">আবার</button></div>
      )}
      {!loading && !error && items.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">এই ফিল্টারে কোনো এন্ট্রি নেই</div>
      )}

      {!loading && !error && items.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[10px] uppercase tracking-wide text-slate-400">
              <tr><th className="px-4 py-3">সময়</th><th className="px-4 py-3">অ্যাক্টর</th><th className="px-4 py-3">মেথড</th><th className="px-4 py-3">এন্ডপয়েন্ট</th><th className="px-4 py-3">ফল</th><th className="px-4 py-3">রেকর্ড</th><th className="px-4 py-3"></th></tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <Fragment key={r._id}>
                  <tr className="border-b border-slate-100">
                    <td className="px-4 py-2 text-slate-500">{bnDate(r.createdAt)}</td>
                    <td className="px-4 py-2 font-bold text-slate-700">{r.actor}</td>
                    <td className="px-4 py-2 font-mono text-slate-600">{r.method}</td>
                    <td className="px-4 py-2 font-mono text-slate-600">{r.endpoint}</td>
                    <td className="px-4 py-2">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${r.ok ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>{r.ok ? `${r.statusCode}` : `${r.statusCode} ব্যর্থ`}</span>
                    </td>
                    <td className="px-4 py-2 text-slate-400">{r.recordId || '—'}</td>
                    <td className="px-4 py-2">
                      <button type="button" onClick={() => setOpen(open === r._id ? null : r._id)} className="text-[10px] font-bold text-[#0F766E]">বিস্তারিত</button>
                    </td>
                  </tr>
                  {open === r._id && (
                    <tr className="border-b border-slate-100 bg-slate-50/60">
                      <td colSpan={7} className="px-4 py-3">
                        <pre className="m-0 max-h-64 overflow-auto whitespace-pre-wrap text-[10px] text-slate-600">{JSON.stringify({ scopes: r.scopes, dryRun: r.dryRun, durationMs: r.durationMs, responseSnapshot: r.responseSnapshot, error: r.error }, null, 2)}</pre>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 text-xs">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-bold disabled:opacity-40">আগের</button>
          <span className="font-semibold text-slate-500">পৃষ্ঠা {page} / {pagination.totalPages}</span>
          <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-bold disabled:opacity-40">পরের</button>
        </div>
      )}
    </div>
  );
}

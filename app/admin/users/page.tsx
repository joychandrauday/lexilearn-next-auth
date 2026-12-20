'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';

const bnDate = (v: string) =>
  v ? new Intl.DateTimeFormat('bn-BD', { timeZone: 'Asia/Dhaka', dateStyle: 'medium' }).format(new Date(v)) : '—';

export default function AdminUsersPage() {
  const [kind, setKind] = useState<'users' | 'leads'>('users');
  const [items, setItems] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [role, setRole] = useState('all');
  const [masked, setMasked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [changing, setChanging] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ kind, q, page: String(page), limit: '25' });
      if (kind === 'users' && role !== 'all') params.set('role', role);
      const res = await fetch(`/api/admin/users?${params}`);
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message || json?.error || 'লোড করা যায়নি');
      setItems(json.items || []);
      setPagination(json.pagination || { page: 1, limit: 25, total: 0, totalPages: 1 });
      setMasked(Boolean(json.masked));
    } catch (e: any) {
      setItems([]);
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [kind, q, page, role]);

  useEffect(() => {
    load();
  }, [load]);

  const changeRole = async (email: string, next: string) => {
    setChanging(email);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, role: next }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || 'রোল বদলানো যায়নি');
      toast.success('রোল আপডেট হয়েছে — ইউজারকে আবার লগইন করতে হবে');
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setChanging(null);
    }
  };

  const exportCsv = () => {
    const params = new URLSearchParams({ kind, q, export: 'csv' });
    if (kind === 'users' && role !== 'all') params.set('role', role);
    window.location.href = `/api/admin/users?${params}`;
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="m-0 text-2xl font-black text-slate-900">ইউজার ও লিড</h1>
          <p className="m-0 mt-1 text-sm text-slate-500">
            {masked ? 'স্কোপড কী/মিউজ অ্যাক্সেসে ইমেইল ও নাম মাস্ক করা। ' : ''}
            {loading ? 'লোড হচ্ছে…' : `মোট ${pagination.total}টি রেকর্ড।`}
          </p>
        </div>
        <button type="button" onClick={exportCsv} className="rounded-xl border border-[#0F766E] bg-white px-4 py-2 text-xs font-bold text-[#0F766E]">
          CSV এক্সপোর্ট
        </button>
      </header>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3">
        <div className="flex gap-1">
          {(['users', 'leads'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => { setKind(k); setPage(1); }}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold ${kind === k ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}
            >
              {k === 'users' ? 'ইউজার' : 'লিড'}
            </button>
          ))}
        </div>
        {kind === 'users' && (
          <select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs">
            <option value="all">সব রোল</option>
            <option value="STUDENT">স্টুডেন্ট</option>
            <option value="ADMIN">অ্যাডমিন</option>
          </select>
        )}
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="নাম / ইমেইল / সোর্স খুঁজুন…"
          className="min-w-[220px] flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
        />
        <button type="button" onClick={load} className="rounded-xl bg-slate-900 px-4 py-1.5 text-xs font-bold text-white">খুঁজুন</button>
      </div>

      {loading && (
        <div className="space-y-2" aria-busy="true">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-12 animate-pulse rounded-xl border border-slate-200 bg-white" />)}
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
          <button onClick={load} className="ml-3 font-bold underline">আবার চেষ্টা করুন</button>
        </div>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          কোনো রেকর্ড পাওয়া যায়নি
        </div>
      )}

      {!loading && !error && items.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[10px] uppercase tracking-wide text-slate-400">
              {kind === 'users' ? (
                <tr>
                  <th className="px-4 py-3">নাম</th>
                  <th className="px-4 py-3">ইমেইল</th>
                  <th className="px-4 py-3">রোল</th>
                  <th className="px-4 py-3">টার্গেট</th>
                  <th className="px-4 py-3">সোর্স</th>
                  <th className="px-4 py-3">যোগদান</th>
                  <th className="px-4 py-3">সক্রিয়</th>
                </tr>
              ) : (
                <tr>
                  <th className="px-4 py-3">ইমেইল</th>
                  <th className="px-4 py-3">নাম</th>
                  <th className="px-4 py-3">সোর্স</th>
                  <th className="px-4 py-3">টার্গেট</th>
                  <th className="px-4 py-3">তারিখ</th>
                </tr>
              )}
            </thead>
            <tbody>
              {items.map((row, i) => (
                <tr key={`${row.email}-${i}`} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60">
                  {kind === 'users' ? (
                    <>
                      <td className="px-4 py-2.5 font-bold text-slate-800">{row.name || '—'}</td>
                      <td className="px-4 py-2.5 text-slate-600">{row.email}</td>
                      <td className="px-4 py-2.5">
                        <select
                          value={row.role}
                          disabled={changing === row.email || masked}
                          onChange={(e) => changeRole(row.email, e.target.value)}
                          className={`rounded-lg border px-2 py-1 text-[11px] font-bold ${row.role === 'ADMIN' ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-slate-300 bg-white text-slate-600'}`}
                        >
                          <option value="STUDENT">STUDENT</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">{row.targetExam || '—'}</td>
                      <td className="px-4 py-2.5 text-slate-500">{row.source || '—'}</td>
                      <td className="px-4 py-2.5 text-slate-500">{bnDate(row.createdAt)}</td>
                      <td className="px-4 py-2.5 text-slate-500">{bnDate(row.lastActiveAt)}</td>
                    </>
                  ) : (
                    <>
                      <td className="px-4 py-2.5 font-bold text-slate-800">{row.email}</td>
                      <td className="px-4 py-2.5 text-slate-600">{row.name || '—'}</td>
                      <td className="px-4 py-2.5 text-slate-500">{row.source || '—'}</td>
                      <td className="px-4 py-2.5 text-slate-500">{row.targetExam || '—'}</td>
                      <td className="px-4 py-2.5 text-slate-500">{bnDate(row.createdAt)}</td>
                    </>
                  )}
                </tr>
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

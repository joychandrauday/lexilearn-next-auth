'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';

const STATUSES = [
  { value: 'new', label: 'নতুন' },
  { value: 'read', label: 'পঠিত' },
  { value: 'archived', label: 'আর্কাইভ' },
  { value: 'feedback', label: 'ফিডব্যাক' },
  { value: 'unsubscribed', label: 'আনসাবস্ক্রাইব' },
  { value: 'bounced', label: 'বাউন্স' },
];

const STATUS_STYLE: Record<string, string> = {
  new: 'bg-amber-100 text-amber-800',
  read: 'bg-slate-100 text-slate-600',
  archived: 'bg-slate-200 text-slate-600',
  feedback: 'bg-teal-100 text-teal-800',
  unsubscribed: 'bg-rose-100 text-rose-800',
  bounced: 'bg-orange-100 text-orange-800',
};

const bnDate = (v: string | null) =>
  v ? new Intl.DateTimeFormat('bn-BD', { timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(v)) : '—';

export default function AdminInboxPage() {
  const [items, setItems] = useState<any[]>([]);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [imap, setImap] = useState<{ configured: boolean; needs: string[] } | null>(null);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [reply, setReply] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ status, q, page: String(page), limit: '25' });
      const res = await fetch(`/api/admin/inbox?${params}`);
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message || json?.error || 'ইনবক্স লোড করা যায়নি');
      setItems(json.data?.items || []);
      setStatusCounts(json.data?.statusCounts || {});
      setImap(json.data?.imap || null);
      setPagination(json.data?.pagination || { page: 1, total: 0, totalPages: 1 });
    } catch (e: any) {
      setItems([]);
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [status, q, page]);

  useEffect(() => {
    load();
  }, [load]);

  const loadDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    setDetail(null);
    try {
      const res = await fetch(`/api/admin/inbox?id=${id}`);
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message || json?.error || 'মেইল লোড করা যায়নি');
      setDetail(json.data);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const toggle = (id: string) => {
    const next = expanded === id ? null : id;
    setExpanded(next);
    setReply('');
    if (next) loadDetail(next);
  };

  const act = async (payload: Record<string, any>, successMsg: string) => {
    setActionBusy(true);
    try {
      const res = await fetch('/api/admin/inbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message || json?.error || 'অ্যাকশন ব্যর্থ');
      if (payload.action === 'reply') {
        const mail = json.data?.mail;
        toast.success(`${successMsg} (${mail?.status || 'logged'})`);
        setReply('');
      } else if (payload.action === 'sync') {
        toast.success(`${successMsg}: ${json.data.fetched}টি দেখা হয়েছে, ${json.data.inserted}টি নতুন`);
      } else {
        toast.success(successMsg);
      }
      load();
      if (expanded) loadDetail(expanded);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setActionBusy(false);
    }
  };

  const sync = async () => {
    setSyncing(true);
    try {
      const res = await fetch('/api/admin/inbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync', limit: 20 }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message || json?.error || 'সিঙ্ক ব্যর্থ');
      toast.success(`ইমেইল সিঙ্ক: ${json.data.fetched}টি দেখা হয়েছে, ${json.data.inserted}টি নতুন, ${json.data.skipped}টি আগেই ছিল`);
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSyncing(false);
    }
  };

  const total = Object.values(statusCounts).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="m-0 text-2xl font-black text-slate-900">ইমেইল ইনবক্স</h1>
          <p className="m-0 mt-1 text-sm text-slate-500">
            IMAP থেকে পড়া হয় — মেইল ডিলিট বা “পঠিত” হিসেবে চিহ্নিত করা হয় না। {loading ? 'লোড হচ্ছে…' : `মোট ${total}টি।`}
          </p>
        </div>
        <button type="button" onClick={sync} disabled={syncing || !imap?.configured} className="rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
          {syncing ? 'সিঙ্ক হচ্ছে…' : 'এখনই সিঙ্ক করুন'}
        </button>
      </header>

      {imap && !imap.configured && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
          IMAP কনফিগার নেই — প্রয়োজন: {imap.needs.join(', ')}। (SMTP_PASS থাকলে IMAP_PASS হিসেবে সেটাই ব্যবহার হয়।)
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => { setStatus('all'); setPage(1); }} className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${status === 'all' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white text-slate-600'}`}>সব ({loading ? '…' : total})</button>
        {STATUSES.map((s) => (
          <button key={s.value} type="button" onClick={() => { setStatus(s.value); setPage(1); }} className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${status === s.value ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white text-slate-600'}`}>
            {s.label} ({loading ? '…' : statusCounts[s.value] || 0})
          </button>
        ))}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="বিষয় / প্রেরক / লেখা…" className="min-w-[200px] flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs" />
        <button type="button" onClick={load} className="rounded-xl bg-slate-900 px-4 py-1.5 text-xs font-bold text-white">খুঁজুন</button>
      </div>

      {loading && <div className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-slate-100" />)}</div>}
      {!loading && error && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error} <button onClick={load} className="font-bold underline">আবার</button></div>}
      {!loading && !error && items.length === 0 && <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">এই ফিল্টারে কোনো মেইল নেই</div>}

      <div className="space-y-2">
        {items.map((m) => {
          const id = String(m._id);
          const open = expanded === id;
          return (
            <article key={id} className="rounded-2xl border border-slate-200 bg-white">
              <button type="button" onClick={() => toggle(id)} className="flex w-full items-start justify-between gap-3 p-4 text-left">
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${STATUS_STYLE[m.status] || 'bg-slate-100 text-slate-600'}`}>{STATUSES.find((s) => s.value === m.status)?.label || m.status}</span>
                    <span className="truncate text-xs font-black text-slate-800">{m.fromEmail || 'অজানা প্রেরক'}</span>
                  </span>
                  <span className="mt-1 block truncate text-sm font-bold text-slate-900">{m.subject || '(বিষয় নেই)'}</span>
                  <span className="mt-0.5 block truncate text-[11px] text-slate-400">{String(m.text || '').slice(0, 140)}</span>
                </span>
                <span className="shrink-0 text-[10px] font-semibold text-slate-400">{bnDate(m.date)}</span>
              </button>

              {open && (
                <div className="border-t border-slate-100 p-4">
                  {detailLoading && <div className="h-20 animate-pulse rounded-xl bg-slate-100" />}
                  {detail?.item && (
                    <>
                      <div className="mb-2 text-[11px] text-slate-500">
                        <strong>{detail.item.fromName || detail.item.fromEmail}</strong> · {detail.item.to || '—'} · {bnDate(detail.item.date)}
                        {detail.item.hasAttachments && <span> · সংযুক্তি: {(detail.item.attachmentNames || []).join(', ')}</span>}
                      </div>
                      <pre className="m-0 max-h-80 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-xs text-slate-700">{detail.item.text || '(কোনো টেক্সট নেই)'}</pre>

                      {detail.feedback && (
                        <p className="m-0 mt-2 text-[11px] font-bold text-teal-700">ফিডব্যাক টিকেট: {detail.feedback.status} ({detail.feedback.id.slice(-6)})</p>
                      )}

                      <div className="mt-3 flex flex-wrap gap-2">
                        {detail.item.status === 'new' && (
                          <button type="button" disabled={actionBusy} onClick={() => act({ action: 'mark', id, status: 'read' }, 'পঠিত হিসেবে চিহ্নিত')} className="rounded-lg border border-slate-300 px-2.5 py-1 text-[10px] font-bold text-slate-600">পঠিত</button>
                        )}
                        <button type="button" disabled={actionBusy} onClick={() => act({ action: 'mark', id, status: 'archived' }, 'আর্কাইভ হয়েছে')} className="rounded-lg border border-slate-300 px-2.5 py-1 text-[10px] font-bold text-slate-600">আর্কাইভ</button>
                        {!detail.item.feedbackId && (
                          <button type="button" disabled={actionBusy} onClick={() => act({ action: 'convert-feedback', id }, 'ফিডব্যাক টিকেট তৈরি হয়েছে')} className="rounded-lg border border-teal-300 px-2.5 py-1 text-[10px] font-bold text-teal-700">ফিডব্যাকে রূপান্তর</button>
                        )}
                      </div>

                      {(detail.item.replies || []).length > 0 && (
                        <div className="mt-3 space-y-1.5">
                          {detail.item.replies.map((r: any, i: number) => (
                            <div key={i} className="rounded-lg bg-[#FBF7EF] p-2 text-[11px] text-slate-700">
                              <strong>উত্তর</strong> · {bnDate(r.at)} · <span className="text-slate-400">{r.emailStatus}</span>
                              <p className="m-0 mt-0.5 whitespace-pre-line">{r.body}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="mt-3 flex gap-2">
                        <textarea rows={2} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="এই মেইলের উত্তর লিখুন…" className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                        <button type="button" disabled={actionBusy || reply.trim().length < 2} onClick={() => act({ action: 'reply', id, body: reply }, 'উত্তর পাঠানো হয়েছে')} className="self-end rounded-xl bg-[#0F766E] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">উত্তর পাঠান</button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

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

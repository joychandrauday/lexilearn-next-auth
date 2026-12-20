'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';

const STATUSES = [
  { value: 'new', label: 'নতুন' },
  { value: 'reviewing', label: 'পর্যালোচনায়' },
  { value: 'planned', label: 'পরিকল্পিত' },
  { value: 'in-progress', label: 'কাজ চলছে' },
  { value: 'done', label: 'সম্পন্ন' },
  { value: 'rejected', label: 'গ্রহণ করা হয়নি' },
];

const TYPES = [
  { value: 'feature', label: 'ফিচার' },
  { value: 'resource', label: 'রিসোর্স' },
  { value: 'bug', label: 'বাগ' },
  { value: 'other', label: 'অন্যান্য' },
];

const PRIORITIES = [
  { value: 'low', label: 'কম' },
  { value: 'normal', label: 'সাধারণ' },
  { value: 'high', label: 'জরুরি' },
  { value: 'urgent', label: 'অতি জরুরি' },
];

const statusLabel = (v: string) => STATUSES.find((s) => s.value === v)?.label || v;

const STATUS_COLOR: Record<string, string> = {
  new: 'bg-amber-100 text-amber-800',
  reviewing: 'bg-blue-100 text-blue-800',
  planned: 'bg-purple-100 text-purple-800',
  'in-progress': 'bg-teal-100 text-teal-800',
  done: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-rose-100 text-rose-800',
};

const bnDate = (v: string) =>
  new Intl.DateTimeFormat('bn-BD', { timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(v));

interface Draft {
  status: string;
  priority: string;
  adminReply: string;
  releaseUrl: string;
  releaseNote: string;
  customMessage: string;
  comment: string;
}

export default function AdminFeedbackPage() {
  const [items, setItems] = useState<any[]>([]);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('all');
  const [type, setType] = useState('all');
  const [priority, setPriority] = useState('all');
  const [q, setQ] = useState('');
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, any[]>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ status, type, priority, q, limit: '50' });
      const res = await fetch(`/api/admin/feedback?${params}`);
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message || json?.error || 'ফিডব্যাক লোড করা যায়নি');
      const data = json.data || {};
      setItems(data.items || []);
      setStatusCounts(data.statusCounts || {});
      const next: Record<string, Draft> = {};
      for (const item of data.items || []) {
        next[String(item._id)] = {
          status: item.status,
          priority: item.priority,
          adminReply: item.adminReply || '',
          releaseUrl: item.releaseUrl || '',
          releaseNote: item.releaseNote || '',
          customMessage: '',
          comment: '',
        };
      }
      setDrafts(next);
    } catch (e: any) {
      setItems([]);
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [status, type, priority, q]);

  useEffect(() => {
    load();
  }, [load]);

  const loadComments = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/feedback?id=${id}`);
      const json = await res.json().catch(() => null);
      if (res.ok) setComments((p) => ({ ...p, [id]: json.data?.comments || [] }));
    } catch {
      /* ignore */
    }
  };

  const toggle = (id: string) => {
    const next = expanded === id ? null : id;
    setExpanded(next);
    if (next) loadComments(id);
  };

  const patchDraft = (id: string, field: keyof Draft, value: string) => {
    setDrafts((p) => ({ ...p, [id]: { ...p[id], [field]: value } }));
  };

  const save = async (id: string) => {
    const d = drafts[id];
    if (!d) return;
    setSavingId(id);
    try {
      const res = await fetch('/api/admin/feedback', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...d }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message || json?.error || 'সেভ হয়নি');
      const email = json.data?.email;
      if (email?.status === 'sent') toast.success('সেভ হয়েছে — রিকোয়েস্টারকে ইমেইল পাঠানো হয়েছে');
      else if (email && ['skipped', 'queued', 'failed'].includes(email.status))
        toast.warning(`সেভ হয়েছে, কিন্তু ইমেইল ${email.status}: ${email.error || 'মেইল প্রোভাইডার নেই'}`);
      else toast.success('সেভ হয়েছে');
      load();
      if (expanded === id) loadComments(id);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSavingId(null);
    }
  };

  const total = Object.values(statusCounts).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="m-0 text-2xl font-black text-slate-900">ফিডব্যাক কিউ</h1>
        <p className="m-0 mt-1 text-sm text-slate-500">
          {loading ? 'লোড হচ্ছে…' : `মোট ${total}টি অনুরোধ`} · স্ট্যাটাস বদলালে রিকোয়েস্টারকে ইন-অ্যাপ ও ইমেইল জানানো হয় (ইমেইল প্রোভাইডার থাকলে)।
        </p>
      </header>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setStatus('all')}
          className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${status === 'all' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white text-slate-600'}`}
        >
          সব ({loading ? '…' : total})
        </button>
        {STATUSES.map((s) => (
          <button
            key={s.value}
            type="button"
            onClick={() => setStatus(s.value)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${status === s.value ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white text-slate-600'}`}
          >
            {s.label} ({loading ? '…' : statusCounts[s.value] || 0})
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3">
        <select value={type} onChange={(e) => setType(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs">
          <option value="all">সব ধরন</option>
          {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <select value={priority} onChange={(e) => setPriority(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs">
          <option value="all">সব প্রায়োরিটি</option>
          {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="শিরোনাম / ইমেইল / বিবরণ খুঁজুন…"
          className="min-w-[220px] flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
        />
        <button type="button" onClick={load} className="rounded-xl bg-slate-900 px-4 py-1.5 text-xs font-bold text-white">রিফ্রেশ</button>
      </div>

      {loading && (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />)}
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
          এই ফিল্টারে কোনো অনুরোধ নেই
        </div>
      )}

      <div className="space-y-3">
        {items.map((item) => {
          const id = String(item._id);
          const d = drafts[id];
          if (!d) return null;
          const open = expanded === id;
          return (
            <article key={id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${STATUS_COLOR[item.status] || 'bg-slate-100 text-slate-700'}`}>
                      {statusLabel(item.status)}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                      {TYPES.find((t) => t.value === item.type)?.label || item.type}
                    </span>
                    <span className="rounded-full bg-[#FBF7EF] px-2 py-0.5 text-[10px] font-bold text-[#8a6a2f]">
                      {PRIORITIES.find((p) => p.value === item.priority)?.label || item.priority}
                    </span>
                    {item.exam && <span className="text-[10px] font-semibold text-slate-400">{item.exam}</span>}
                  </div>
                  <h2 className="m-0 mt-1.5 text-sm font-black text-slate-900">{item.title}</h2>
                  <p className="m-0 mt-0.5 text-[11px] text-slate-400">
                    {item.requesterEmail} · {bnDate(item.createdAt)}
                  </p>
                </div>
                <button type="button" onClick={() => toggle(id)} className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-600">
                  {open ? 'বন্ধ করুন' : 'বিস্তারিত ও অ্যাকশন'}
                </button>
              </div>

              {open && (
                <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
                  <p className="m-0 whitespace-pre-line rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">{item.description}</p>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-[11px] font-black text-slate-600">
                      স্ট্যাটাস
                      <select value={d.status} onChange={(e) => patchDraft(id, 'status', e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs">
                        {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                      </select>
                    </label>
                    <label className="block text-[11px] font-black text-slate-600">
                      প্রায়োরিটি
                      <select value={d.priority} onChange={(e) => patchDraft(id, 'priority', e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs">
                        {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                      </select>
                    </label>
                  </div>

                  <label className="block text-[11px] font-black text-slate-600">
                    অ্যাডমিনের উত্তর (ইউজার দেখবে)
                    <textarea rows={2} value={d.adminReply} onChange={(e) => patchDraft(id, 'adminReply', e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                  </label>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-[11px] font-black text-slate-600">
                      রিলিজ URL
                      <input value={d.releaseUrl} onChange={(e) => patchDraft(id, 'releaseUrl', e.target.value)} placeholder="https://…" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                    </label>
                    <label className="block text-[11px] font-black text-slate-600">
                      রিলিজ নোট
                      <input value={d.releaseNote} onChange={(e) => patchDraft(id, 'releaseNote', e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                    </label>
                  </div>

                  <label className="block text-[11px] font-black text-slate-600">
                    কাস্টম নোটিফিকেশন বার্তা (স্ট্যাটাস বদলালে ইমেইলে যাবে)
                    <input value={d.customMessage} onChange={(e) => patchDraft(id, 'customMessage', e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                  </label>

                  <label className="block text-[11px] font-black text-slate-600">
                    অভ্যন্তরীণ/পাবলিক মন্তব্য (ঐচ্ছিক)
                    <input value={d.comment} onChange={(e) => patchDraft(id, 'comment', e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button type="button" onClick={() => save(id)} disabled={savingId === id} className="rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
                      {savingId === id ? 'সেভ হচ্ছে…' : 'সেভ করুন ও জানান'}
                    </button>
                    <span className="text-[10px] text-slate-400">
                      শেষ আপডেট: {bnDate(item.updatedAt)}
                    </span>
                  </div>

                  <div>
                    <h3 className="mb-1 mt-2 text-[11px] font-black text-slate-600">টাইমলাইন</h3>
                    <ol className="m-0 list-none space-y-1 border-l-2 border-slate-100 pl-3 text-[11px] text-slate-500">
                      {(item.statusHistory || []).map((t: any, i: number) => (
                        <li key={i}>{statusLabel(t.status)} · {t.note || '—'} · {bnDate(t.at)}</li>
                      ))}
                    </ol>
                  </div>

                  <div>
                    <h3 className="mb-1 mt-2 text-[11px] font-black text-slate-600">মন্তব্য</h3>
                    {(comments[id] || []).length === 0 ? (
                      <p className="m-0 text-[11px] text-slate-400">কোনো মন্তব্য নেই</p>
                    ) : (
                      <div className="space-y-1.5">
                        {comments[id].map((c: any) => (
                          <div key={c._id} className="rounded-lg bg-slate-50 p-2 text-[11px]">
                            <strong>{c.authorRole === 'admin' ? 'অ্যাডমিন' : c.authorEmail}</strong>
                            {c.isInternal ? ' (অভ্যন্তরীণ)' : ''} · <span className="text-slate-400">{bnDate(c.createdAt)}</span>
                            <p className="m-0 mt-0.5 whitespace-pre-line text-slate-700">{c.body}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

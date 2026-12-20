'use client';

import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';

const TYPES = [
  { value: 'feature', label: 'ফিচার অনুরোধ' },
  { value: 'resource', label: 'রিসোর্স অনুরোধ' },
  { value: 'bug', label: 'বাগ রিপোর্ট' },
  { value: 'other', label: 'অন্যান্য' },
];

const EXAMS = ['বিসিএস', 'বাংলাদেশ ব্যাংক AD', 'কম্বাইন্ড ব্যাংক', 'প্রাইমারি শিক্ষক', 'এনটিআরসিএ', 'অন্যান্য'];

const STATUS_LABEL: Record<string, string> = {
  new: 'নতুন',
  reviewing: 'পর্যালোচনায়',
  planned: 'পরিকল্পিত',
  'in-progress': 'কাজ চলছে',
  done: 'সম্পন্ন',
  rejected: 'গ্রহণ করা হয়নি',
};

const STATUS_STYLE: Record<string, string> = {
  new: 'bg-amber-50 text-amber-800 border-amber-200',
  reviewing: 'bg-blue-50 text-blue-800 border-blue-200',
  planned: 'bg-purple-50 text-purple-800 border-purple-200',
  'in-progress': 'bg-teal-50 text-teal-800 border-teal-200',
  done: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-800 border-rose-200',
};

function StatusChip({ status }: { status: string }) {
  return (
    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-black ${STATUS_STYLE[status] || 'bg-slate-50 text-slate-600 border-slate-200'}`}>
      {STATUS_LABEL[status] || status}
    </span>
  );
}

const bnDateTime = (v: string) =>
  new Intl.DateTimeFormat('bn-BD', { timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(v));

function FeedbackContent() {
  const { status, data: session } = useSession();
  const searchParams = useSearchParams();
  const openId = searchParams.get('request');

  const [type, setType] = useState('feature');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [exam, setExam] = useState('');
  const [track, setTrack] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [duplicate, setDuplicate] = useState<{ id: string; title: string; status: string } | null>(null);

  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState('');
  const [detail, setDetail] = useState<Record<string, any>>({});
  const [expanded, setExpanded] = useState<string | null>(openId);
  const [reply, setReply] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setListError('');
    try {
      const res = await fetch('/api/feedback');
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || 'তালিকা লোড করা যায়নি');
      setItems(json.items || []);
    } catch (e: any) {
      setItems([]);
      setListError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === 'authenticated') load();
    if (status === 'unauthenticated') setLoading(false);
  }, [status, load]);

  const loadDetail = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/feedback/${id}`);
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || 'বিস্তারিত লোড করা যায়নি');
      setDetail((prev) => ({ ...prev, [id]: json }));
    } catch (e: any) {
      toast.error(e.message);
    }
  }, []);

  useEffect(() => {
    if (expanded) loadDetail(expanded);
  }, [expanded, loadDetail]);

  const submit = async (force = false) => {
    if (status !== 'authenticated') {
      toast.error('ফিডব্যাক পাঠাতে লগইন করুন');
      return;
    }
    if (!title.trim() || description.trim().length < 10) {
      toast.error('শিরোনাম দিন এবং অন্তত ১০ অক্ষরের বিবরণ লিখুন');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          title,
          description,
          exam,
          track,
          force,
          name: session?.user?.name || '',
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.status === 409 && json?.duplicate) {
        setDuplicate(json.candidate);
        toast.info('একই ধরনের অনুরোধ আগেই পাঠানো হয়েছে — নিচে দেখুন');
        return;
      }
      if (!res.ok) throw new Error(json?.error || 'পাঠানো যায়নি');
      toast.success('আপনার অনুরোধ জমা হয়েছে — স্ট্যাটাস এখানেই দেখতে পাবেন');
      setTitle('');
      setDescription('');
      setExam('');
      setTrack('');
      setDuplicate(null);
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const sendReply = async (id: string) => {
    const body = (reply[id] || '').trim();
    if (body.length < 2) return;
    try {
      const res = await fetch(`/api/feedback/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body, name: session?.user?.name || '' }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || 'মন্তব্য পাঠানো যায়নি');
      setReply((p) => ({ ...p, [id]: '' }));
      loadDetail(id);
      toast.success('মন্তব্য যোগ হয়েছে');
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <header className="mb-6">
        <h1 className="m-0 text-2xl font-black text-slate-900">ফিডব্যাক ও ফিচার অনুরোধ</h1>
        <p className="m-0 mt-1.5 text-sm leading-relaxed text-slate-600">
          নতুন ফিচার, রিসোর্স, বাগ বা অন্য কিছু জানান। প্রতিটি অনুরোধের স্ট্যাটাস এখানেই দেখতে পাবেন।
        </p>
      </header>

      {status === 'unauthenticated' && (
        <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          জমা দেওয়ার জন্য <Link href="/login?callbackUrl=/feedback" className="font-bold underline">লগইন করুন</Link>।
          পড়া ও ফর্ম পূরণ গেস্ট হিসেবেও করতে পারেন, তবে পাঠাতে লগইন লাগবে।
        </div>
      )}

      <section className="rounded-3xl border border-[#E7DFD0] bg-white p-5 sm:p-6">
        <h2 className="m-0 text-base font-black text-slate-900">নতুন অনুরোধ</h2>

        <div className="mt-3 flex flex-wrap gap-2">
          {TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setType(t.value)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${
                type === t.value
                  ? 'border-[#0F766E] bg-[#0F766E] text-white'
                  : 'border-slate-300 bg-white text-slate-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <label className="mt-4 block text-xs font-black text-slate-700" htmlFor="fb-title">শিরোনাম</label>
        <input
          id="fb-title"
          value={title}
          maxLength={160}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="সংক্ষেপে কী দরকার"
          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none"
        />

        <label className="mt-3 block text-xs font-black text-slate-700" htmlFor="fb-desc">বিবরণ</label>
        <textarea
          id="fb-desc"
          value={description}
          maxLength={4000}
          rows={5}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="কী সমস্যা বা কী যোগ হলে ভালো হয় — বিস্তারিত লিখুন"
          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none"
        />
        <div className="mt-1 text-right text-[10px] text-slate-400">{description.length} / ৪০০০</div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-black text-slate-700" htmlFor="fb-exam">পরীক্ষা</label>
            <select
              id="fb-exam"
              value={exam}
              onChange={(e) => setExam(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">বাছাই করুন (ঐচ্ছিক)</option>
              {EXAMS.map((e) => <option key={e} value={e}>{e}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-black text-slate-700" htmlFor="fb-track">ট্র্যাক / টপিক</label>
            <input
              id="fb-track"
              value={track}
              maxLength={80}
              onChange={(e) => setTrack(e.target.value)}
              placeholder="যেমন: প্রিপেয়ার → ব্যাংক"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        {duplicate && (
          <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
            <p className="m-0 font-bold">মিল পাওয়া গেছে: “{duplicate.title}” ({STATUS_LABEL[duplicate.status] || duplicate.status})</p>
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => { setExpanded(duplicate.id); setDuplicate(null); }} className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-bold">
                পুরোনো অনুরোধ দেখুন
              </button>
              <button type="button" onClick={() => submit(true)} disabled={submitting} className="rounded-lg bg-amber-600 px-3 py-1.5 font-bold text-white disabled:opacity-50">
                তবুও পাঠান
              </button>
            </div>
          </div>
        )}

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={() => submit(false)}
            disabled={submitting || !title.trim() || description.trim().length < 10}
            className="rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#115E59] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? 'পাঠানো হচ্ছে…' : 'অনুরোধ পাঠান'}
          </button>
        </div>
      </section>

      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="m-0 text-base font-black text-slate-900">আমার অনুরোধ</h2>
          {status === 'authenticated' && (
            <button type="button" onClick={load} className="text-xs font-bold text-[#0F766E] hover:underline">রিফ্রেশ</button>
          )}
        </div>

        {loading && (
          <div className="space-y-2" aria-busy="true">
            {[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl border border-slate-200 bg-white" />)}
          </div>
        )}

        {!loading && listError && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {listError}
            <button onClick={load} className="ml-2 font-bold underline">আবার চেষ্টা করুন</button>
          </div>
        )}

        {!loading && status === 'unauthenticated' && (
          <p className="text-sm text-slate-500">লগইন করলে আপনার অনুরোধগুলো এখানে দেখা যাবে।</p>
        )}

        {!loading && status === 'authenticated' && !listError && items.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
            এখনো কোনো অনুরোধ পাঠানো হয়নি
          </div>
        )}

        <div className="space-y-3">
          {items.map((item) => {
            const isOpen = expanded === String(item._id);
            const d = detail[String(item._id)];
            return (
              <article key={item._id} className="rounded-2xl border border-slate-200 bg-white p-4">
                <button
                  type="button"
                  onClick={() => setExpanded(isOpen ? null : String(item._id))}
                  className="flex w-full items-start justify-between gap-3 text-left"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-black text-slate-900">{item.title}</span>
                    <span className="mt-1 block text-[11px] text-slate-400">
                      {TYPES.find((t) => t.value === item.type)?.label} · {bnDateTime(item.createdAt)}
                    </span>
                  </span>
                  <StatusChip status={item.status} />
                </button>

                {isOpen && (
                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <p className="m-0 whitespace-pre-line text-sm leading-relaxed text-slate-700">{item.description}</p>
                    {(item.adminReply || item.releaseNote || item.releaseUrl) && (
                      <div className="mt-3 rounded-xl border border-[#D9C9A3] bg-[#FBF7EF] p-3 text-xs text-slate-700">
                        {item.adminReply && <p className="m-0"><strong>অ্যাডমিনের উত্তর:</strong> {item.adminReply}</p>}
                        {item.releaseNote && <p className="m-0 mt-1"><strong>নোট:</strong> {item.releaseNote}</p>}
                        {item.releaseUrl && (
                          <a href={item.releaseUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block font-bold text-[#0F766E] underline">
                            রিলিজ দেখুন →
                          </a>
                        )}
                      </div>
                    )}

                    {!d && <div className="mt-3 h-12 animate-pulse rounded-xl bg-slate-100" />}
                    {d && (
                      <>
                        <h3 className="mb-2 mt-4 text-xs font-black text-slate-700">স্ট্যাটাস টাইমলাইন</h3>
                        <ol className="m-0 list-none space-y-2 border-l-2 border-slate-100 pl-4">
                          {(d.timeline || []).map((t: any, i: number) => (
                            <li key={i} className="relative text-xs text-slate-600">
                              <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-[#0F766E]" />
                              <StatusChip status={t.status} />
                              <span className="ml-2">{t.note}</span>
                              <span className="ml-1 text-[10px] text-slate-400">{bnDateTime(t.at)}</span>
                            </li>
                          ))}
                        </ol>

                        {(d.comments || []).length > 0 && (
                          <>
                            <h3 className="mb-2 mt-4 text-xs font-black text-slate-700">আলোচনা</h3>
                            <div className="space-y-2">
                              {d.comments.map((c: any) => (
                                <div key={c._id} className={`rounded-xl p-2.5 text-xs ${c.authorRole === 'admin' ? 'bg-[#FBF7EF] border border-[#E7DFD0]' : 'bg-slate-50'}`}>
                                  <div className="mb-1 font-bold text-slate-700">
                                    {c.authorRole === 'admin' ? 'অ্যাডমিন' : 'আপনি'} · <span className="font-normal text-slate-400">{bnDateTime(c.createdAt)}</span>
                                  </div>
                                  <p className="m-0 whitespace-pre-line text-slate-700">{c.body}</p>
                                </div>
                              ))}
                            </div>
                          </>
                        )}

                        <div className="mt-3 flex gap-2">
                          <input
                            value={reply[String(item._id)] || ''}
                            onChange={(e) => setReply((p) => ({ ...p, [String(item._id)]: e.target.value }))}
                            placeholder="অতিরিক্ত তথ্য বা মন্তব্য লিখুন…"
                            className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                          />
                          <button type="button" onClick={() => sendReply(String(item._id))} className="rounded-xl bg-slate-800 px-3 py-2 text-xs font-bold text-white">
                            পাঠান
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default function FeedbackPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 py-10"><div className="h-24 animate-pulse rounded-2xl bg-slate-100" /></div>}>
      <FeedbackContent />
    </Suspense>
  );
}

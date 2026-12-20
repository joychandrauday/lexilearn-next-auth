'use client';

import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useCallback, useEffect, useState } from 'react';
import { toBnDigits } from '../../lib/bn-digits';

interface NotificationItem {
  _id: string;
  title: string;
  body: string;
  link: string;
  readAt: string | null;
  createdAt: string;
  type: string;
}

const bnDate = (value: string) =>
  new Intl.DateTimeFormat('bn-BD', {
    timeZone: 'Asia/Dhaka',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));

export default function NotificationsPage() {
  const { status } = useSession();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [onlyUnread, setOnlyUnread] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/notifications?limit=50');
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || 'নোটিফিকেশন লোড করা যায়নি');
      setItems(json.items || []);
      setUnread(json.unreadCount || 0);
    } catch (e: any) {
      setItems([]);
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === 'authenticated') load();
    if (status === 'unauthenticated') setLoading(false);
  }, [status, load]);

  const markRead = async (id?: string) => {
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(id ? { id } : {}),
    }).catch(() => {});
    window.dispatchEvent(new Event('notifications-updated'));
    load();
  };

  if (status !== 'authenticated') {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="m-0 text-xl font-black text-slate-900">নোটিফিকেশন দেখতে লগইন করুন</h1>
        <Link
          href="/login?callbackUrl=/notifications"
          className="mt-4 inline-block rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-bold text-white"
        >
          লগইন করুন
        </Link>
      </div>
    );
  }

  const visible = onlyUnread ? items.filter((n) => !n.readAt) : items;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="m-0 text-2xl font-black text-slate-900">নোটিফিকেশন</h1>
          <p className="m-0 mt-1 text-sm text-slate-500">
            {unread > 0 ? `${toBnDigits(unread)}টি অপঠিত` : 'সব পড়া হয়েছে'}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setOnlyUnread((v) => !v)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${
              onlyUnread ? 'border-[#0F766E] bg-[#0F766E] text-white' : 'border-slate-300 bg-white text-slate-600'
            }`}
          >
            শুধু অপঠিত
          </button>
          {unread > 0 && (
            <button
              type="button"
              onClick={() => markRead()}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-600"
            >
              সব পড়া হিসেবে চিহ্নিত করুন
            </button>
          )}
        </div>
      </header>

      {loading && (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
          <button onClick={load} className="ml-3 font-bold underline">আবার চেষ্টা করুন</button>
        </div>
      )}

      {!loading && !error && visible.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {onlyUnread ? 'কোনো অপঠিত নোটিফিকেশন নেই' : 'এখনো কোনো নোটিফিকেশন নেই'}
        </div>
      )}

      <ul className="m-0 list-none space-y-3 p-0">
        {visible.map((n) => (
          <li
            key={n._id}
            className={`rounded-2xl border bg-white p-4 ${n.readAt ? 'border-slate-200' : 'border-[#C5A880]/60'}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="m-0 text-sm font-black text-slate-900">{n.title}</p>
                {n.body && <p className="m-0 mt-1 text-xs leading-relaxed text-slate-600">{n.body}</p>}
                <p className="m-0 mt-1.5 text-[10px] font-semibold text-slate-400">{bnDate(n.createdAt)}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                {!n.readAt && <span className="h-2 w-2 rounded-full bg-amber-500" aria-label="অপঠিত" />}
                {n.link && (
                  <Link
                    href={n.link}
                    onClick={() => !n.readAt && markRead(n._id)}
                    className="text-xs font-bold text-[#0F766E] hover:underline"
                  >
                    দেখুন →
                  </Link>
                )}
                {!n.readAt && (
                  <button
                    type="button"
                    onClick={() => markRead(n._id)}
                    className="text-[10px] font-semibold text-slate-400 hover:text-slate-600"
                  >
                    পড়া হয়েছে
                  </button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

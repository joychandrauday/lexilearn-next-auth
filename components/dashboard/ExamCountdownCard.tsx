'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { Bell, CalendarClock, CheckCircle2, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { toBnDigits } from '@/lib/bn-digits';
import type { CountdownPlanItem } from '@/lib/exam-countdown';

interface SuggestedCircular {
  circularId: string;
  titleBn: string;
  organisation: string;
  categoryLabelBn: string;
  deadlineBn: string | null;
  examDateBn: string | null;
  daysLeft: number | null;
}

export default function ExamCountdownCard() {
  const { status } = useSession();
  const [loading, setLoading] = useState(true);
  const [followed, setFollowed] = useState<CountdownPlanItem[]>([]);
  const [suggested, setSuggested] = useState<SuggestedCircular[]>([]);
  const [alertOptIn, setAlertOptIn] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadCountdowns = useCallback(async () => {
    if (status !== 'authenticated') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/me/countdown', { cache: 'no-store' });
      const data = await res.json();
      if (data?.success && !data.guest) {
        setFollowed(data.followed || []);
        setSuggested(data.suggested || []);
        setAlertOptIn(Boolean(data.alertOptIn));
      }
    } catch {
      /* non-blocking */
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    if (status === 'loading') return;
    void loadCountdowns();
  }, [status, loadCountdowns]);

  const toggleFollow = async (circularId: string, follow: boolean) => {
    setBusyId(circularId);
    try {
      const res = await fetch('/api/circulars/follow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ circularId, follow }),
      });
      if (res.ok) {
        toast.success(follow ? 'পরীক্ষা কাউন্টডাউনে যুক্ত হয়েছে' : 'অনুসরণ বাতিল করা হয়েছে');
        await loadCountdowns();
      }
    } catch {
      toast.error('আপডেট করা যায়নি');
    } finally {
      setBusyId(null);
    }
  };

  const toggleAlertOptIn = async () => {
    const next = !alertOptIn;
    setAlertOptIn(next);
    try {
      const res = await fetch('/api/circulars/follow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alertOptIn: next }),
      });
      if (res.ok) {
        toast.success(
          next
            ? '৭, ৩ ও ১ দিন আগে অ্যালার্ট চালু হয়েছে'
            : 'সার্কুলার অ্যালার্ট বন্ধ করা হয়েছে'
        );
      }
    } catch {
      setAlertOptIn(!next);
    }
  };

  if (status !== 'authenticated' || loading) return null;

  return (
    <section
      aria-label="পরীক্ষার কাউন্টডাউন পরিকল্পনা"
      className="rounded-3xl border border-line bg-white p-5 sm:p-7 shadow-xs space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-primary bg-primary-tint border border-teal-200 px-2.5 py-0.5 rounded-full">
            <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
            পরীক্ষা কাউন্টডাউন ও দৈনিক কোটা
          </span>
          <h2 className="text-xl font-black text-ink m-0 mt-1.5">অনুসরণকৃত পরীক্ষার কাউন্টডাউন</h2>
        </div>

        <button
          type="button"
          onClick={() => void toggleAlertOptIn()}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold cursor-pointer transition ${
            alertOptIn
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-line bg-cream text-muted'
          }`}
        >
          <Bell className="w-3.5 h-3.5" aria-hidden="true" />
          {alertOptIn ? '৭ / ৩ / ১ দিন আগে অ্যালার্ট চালু' : 'অ্যালার্ট চালু করুন (৭/৩/১ দিন)'}
        </button>
      </div>

      {followed.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {followed.map((item) => (
            <article
              key={item.circularId}
              className="rounded-2xl border border-line bg-cream/70 p-4 space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-white border border-line text-ink">
                    {item.categoryLabelBn}
                  </span>
                  <button
                    type="button"
                    disabled={busyId === item.circularId}
                    onClick={() => void toggleFollow(item.circularId, false)}
                    className="text-[11px] font-bold text-muted hover:text-rose-700 bg-transparent border-none p-0 cursor-pointer"
                  >
                    আনফলো
                  </button>
                </div>

                <h3 className="text-sm font-black text-ink m-0 leading-snug">
                  <Link href={`/circulars/${item.circularId}`} className="text-ink no-underline hover:text-primary">
                    {item.titleBn}
                  </Link>
                </h3>
                <p className="text-[11px] text-muted m-0">{item.organisation}</p>
              </div>

              {/* Real date countdown (never invented) */}
              <div className="rounded-xl border border-line bg-white p-3 space-y-1.5 text-xs">
                {item.countdownDaysLeft !== null ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-muted inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                      {item.countdownLabelBn}:
                    </span>
                    <span className="text-base font-black text-primary">
                      {item.countdownDaysLeft === 0
                        ? 'আজই নির্ধারিত দিন'
                        : `${toBnDigits(item.countdownDaysLeft)} দিন বাকি`}
                    </span>
                  </div>
                ) : (
                  <p className="text-xs font-bold text-amber-800 m-0">
                    অফিশিয়াল তারিখ এখনো ঘোষিত হয়নি
                  </p>
                )}
                {item.examDateBn && (
                  <p className="text-[11px] text-muted m-0">পরীক্ষার তারিখ: {item.examDateBn}</p>
                )}
                {item.deadlineBn && (
                  <p className="text-[11px] text-muted m-0">আবেদনের শেষ তারিখ: {item.deadlineBn}</p>
                )}
              </div>

              {/* Progress bar + daily quota */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-ink">
                    সিলেবাস অগ্রগতি: {toBnDigits(item.completedTopics)} / {toBnDigits(item.totalTopics)} টপিক
                  </span>
                  <span className="text-primary">{toBnDigits(item.progressPercent)}%</span>
                </div>
                <div className="h-2 rounded-full bg-white border border-line overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all"
                    style={{ width: `${Math.max(2, item.progressPercent)}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1">
                  <span className="font-bold text-muted">
                    {item.dailyQuota !== null
                      ? `দৈনিক লক্ষ্য: প্রতিদিন ${toBnDigits(item.dailyQuota)}টি টপিক (${toBnDigits(item.topicsRemaining)}টি বাকি)`
                      : `বাকি টপিক: ${toBnDigits(item.topicsRemaining)}টি`}
                  </span>
                  <Link
                    href={`/prepare/${item.prepareSlug}`}
                    className="font-black text-primary no-underline hover:underline"
                  >
                    পড়া শুরু করুন →
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-line bg-cream/60 p-4 space-y-3">
          <p className="text-xs sm:text-sm text-ink font-semibold m-0">
            আপনার পছন্দের চাকরির সার্কুলার অনুসরণ করলে আসল তারিখ অনুযায়ী দৈনিক টপিক কোটা ও ৭/৩/১ দিন আগের রিমাইন্ডার এখানে দেখতে পাবেন।
          </p>
          {suggested.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-3">
              {suggested.map((s) => (
                <div key={s.circularId} className="rounded-xl border border-line bg-white p-3 space-y-2">
                  <span className="text-[10px] font-black text-primary">{s.categoryLabelBn}</span>
                  <p className="text-xs font-bold text-ink m-0 line-clamp-2">{s.titleBn}</p>
                  {s.daysLeft !== null && (
                    <p className="text-[11px] text-muted m-0">{toBnDigits(s.daysLeft)} দিন বাকি</p>
                  )}
                  <button
                    type="button"
                    disabled={busyId === s.circularId}
                    onClick={() => void toggleFollow(s.circularId, true)}
                    className="w-full rounded-lg bg-primary px-3 py-1.5 text-[11px] font-black text-white border-none cursor-pointer"
                  >
                    <CheckCircle2 className="w-3 h-3 inline mr-1" aria-hidden="true" />
                    অনুসরণ করুন
                  </button>
                </div>
              ))}
            </div>
          )}
          <Link href="/circulars" className="inline-block text-xs font-black text-primary underline">
            সব সার্কুলার দেখুন →
          </Link>
        </div>
      )}
    </section>
  );
}

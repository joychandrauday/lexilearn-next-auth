'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { Award, ShieldCheck, Users } from 'lucide-react';
import { toast } from 'sonner';
import { toBnDigits } from '@/lib/bn-digits';
import { dhakaDateLabelFromStr } from '@/lib/date-dhaka';
import { CANONICAL_EXAMS } from '@/lib/config/exams';
import type { WeeklyCohortSummary } from '@/lib/weekly-cohort';

export default function WeeklyCohortCard() {
  const { status } = useSession();
  const [loading, setLoading] = useState(true);
  const [cohort, setCohort] = useState<WeeklyCohortSummary | null>(null);
  const [selectedTrack, setSelectedTrack] = useState('bcs');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (status !== 'authenticated') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/me/cohort', { cache: 'no-store' });
      const data = await res.json();
      if (data?.success && !data.guest && data.cohort) {
        setCohort(data.cohort);
        setSelectedTrack(data.cohort.trackId);
      }
    } catch {
      /* non-blocking */
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    if (status === 'loading') return;
    void load();
  }, [status, load]);

  const updateOptIn = async (optIn: boolean, examTrack?: string) => {
    if (saving) return;
    setSaving(true);
    try {
      const res = await fetch('/api/me/cohort', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          optIn,
          examTrack: examTrack || selectedTrack,
        }),
      });
      const data = await res.json();
      if (data?.success && data.cohort) {
        setCohort(data.cohort);
        setSelectedTrack(data.cohort.trackId);
        toast.success(
          optIn
            ? 'সাপ্তাহিক ট্র্যাক কহর্টে যুক্ত হয়েছেন'
            : 'সাপ্তাহিক কহর্ট থেকে সরে এসেছেন'
        );
      }
    } catch {
      toast.error('আপডেট করা যায়নি');
    } finally {
      setSaving(false);
    }
  };

  if (status !== 'authenticated' || loading || !cohort) return null;

  return (
    <section
      aria-label="সাপ্তাহিক ট্র্যাক অবস্থান"
      className="rounded-3xl border border-line bg-white p-5 sm:p-7 shadow-xs space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-primary bg-primary-tint border border-teal-200 px-2.5 py-0.5 rounded-full">
            <Award className="w-3.5 h-3.5" aria-hidden="true" />
            সাপ্তাহিক কহর্ট · প্রতি শনিবার রিসেট
          </span>
          <h2 className="text-xl font-black text-ink m-0 mt-1.5">
            {cohort.trackLabelBn} — আপনার ব্যক্তিগত অবস্থান
          </h2>
          <p className="text-xs text-muted m-0 mt-0.5">
            সপ্তাহ: {dhakaDateLabelFromStr(cohort.weekStart, { day: 'numeric', month: 'short' })} –{' '}
            {dhakaDateLabelFromStr(cohort.weekEnd, { day: 'numeric', month: 'short' })} · কোনো পাবলিক বোর্ড নেই, শুধু আপনার ব্যক্তিগত অবস্থান
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => void updateOptIn(!cohort.optedIn)}
          className={`rounded-xl px-4 py-2 text-xs font-black cursor-pointer transition ${
            cohort.optedIn
              ? 'border border-line bg-cream text-ink hover:border-rose-300'
              : 'bg-primary text-white border-none hover:bg-primary-dark'
          }`}
        >
          {cohort.optedIn ? 'কহর্ট অপ্ট-আউট করুন' : 'কহর্টে যোগ দিন (অপ্ট-ইন)'}
        </button>
      </div>

      {/* Track selector */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <label htmlFor="cohort-track-select" className="font-bold text-muted">
          পরীক্ষার ট্র্যাক:
        </label>
        <select
          id="cohort-track-select"
          value={selectedTrack}
          onChange={(e) => {
            const val = e.target.value;
            setSelectedTrack(val);
            if (cohort.optedIn) void updateOptIn(true, val);
          }}
          className="rounded-xl border border-line bg-cream px-3 py-1.5 text-xs font-bold text-ink"
        >
          {CANONICAL_EXAMS.map((ex) => (
            <option key={ex.id} value={ex.id}>
              {ex.labelBn}
            </option>
          ))}
        </select>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-line bg-cream p-3.5 text-center">
          <div className="text-xl font-black text-primary">{toBnDigits(cohort.myScore)}</div>
          <div className="text-[11px] font-bold text-muted">এই সপ্তাহের সঠিক উত্তর</div>
        </div>
        <div className="rounded-2xl border border-line bg-cream p-3.5 text-center">
          <div className="text-xl font-black text-ink">{toBnDigits(cohort.participantsCount)} জন</div>
          <div className="text-[11px] font-bold text-muted">সক্রিয় অংশগ্রহণকারী</div>
        </div>
        <div className="rounded-2xl border border-line bg-cream p-3.5 text-center">
          <div className="text-xl font-black text-ink">
            {cohort.eligible && cohort.privateRank ? `#${toBnDigits(cohort.privateRank)}` : '—'}
          </div>
          <div className="text-[11px] font-bold text-muted">ব্যক্তিগত র‍্যাংক</div>
        </div>
        <div className="rounded-2xl border border-line bg-cream p-3.5 text-center">
          <div className="text-xl font-black text-emerald-700">
            {cohort.eligible && cohort.percentile ? `${toBnDigits(cohort.percentile)}%` : '—'}
          </div>
          <div className="text-[11px] font-bold text-muted">পার্সেন্টাইল</div>
        </div>
      </div>

      {/* Honest status message */}
      <div className="rounded-2xl border border-line bg-cream/60 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-2 font-bold text-ink">
          {cohort.eligible ? (
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
          ) : (
            <Users className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
          )}
          {cohort.messageBn}
          {cohort.optedIn && cohort.participantsCount < cohort.minRequired
            ? ` (বর্তমানে ${toBnDigits(cohort.participantsCount)} / ${toBnDigits(cohort.minRequired)} জন)`
            : ''}
        </span>
        {cohort.myAttempts === 0 && (
          <Link href="/daily-10" className="font-black text-primary no-underline hover:underline">
            আজকের ১০ সমাধান করুন →
          </Link>
        )}
      </div>
    </section>
  );
}

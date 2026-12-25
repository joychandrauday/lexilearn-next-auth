'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { Check, Flame, Layers, RotateCw, X } from 'lucide-react';
import { toast } from 'sonner';
import { toBnDigits } from '@/lib/bn-digits';

interface VocabCard {
  wordId: string;
  word: string;
  partOfSpeech: string;
  meaningBn: string;
  meaningEn: string;
  mnemonic: string;
  exampleSentence: string;
  synonyms: string[];
  antonyms: string[];
  examLabel: string;
  repetitions: number;
  intervalDays: number;
  reviewedToday: boolean;
}

export default function DailyVocabFlashcards() {
  const { status } = useSession();
  const [loading, setLoading] = useState(true);
  const [guest, setGuest] = useState(false);
  const [cards, setCards] = useState<VocabCard[]>([]);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [doneIds, setDoneIds] = useState<Record<string, boolean>>({});
  const [streak, setStreak] = useState<number | null>(null);
  const [reviewedTodayCount, setReviewedTodayCount] = useState(0);

  const loadCards = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/words/daily-flashcards', { cache: 'no-store' });
      const data = await res.json();
      if (data?.success) {
        setGuest(Boolean(data.guest));
        setCards(data.cards || []);
        setStreak(data.streak ?? null);
        setReviewedTodayCount(data.reviewedTodayCount || 0);
        setIdx(0);
        setFlipped(false);
      }
    } catch {
      /* non-blocking */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === 'loading') return;
    void loadCards();
  }, [status, loadCards]);

  const current = cards[idx] || null;
  const sessionDone = Object.keys(doneIds).length;
  const allCompleted = cards.length > 0 && sessionDone >= cards.length;

  const handleRate = async (known: boolean) => {
    if (!current || submitting) return;
    if (guest) {
      setDoneIds((prev) => ({ ...prev, [current.wordId]: known }));
      setFlipped(false);
      if (idx + 1 < cards.length) {
        setIdx((i) => i + 1);
      } else {
        toast.info('গেস্ট প্র্যাকটিস শেষ! অগ্রগতি ও স্ট্রিক সেভ করতে লগইন করুন।');
      }
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/words/daily-flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wordId: current.wordId,
          word: current.word,
          known,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data?.error || 'সেভ করা যায়নি');
        return;
      }
      setDoneIds((prev) => ({ ...prev, [current.wordId]: known }));
      if (typeof data.streak === 'number') setStreak(data.streak);
      if (typeof data.reviewedTodayCount === 'number') setReviewedTodayCount(data.reviewedTodayCount);

      toast.success(
        known
          ? `চমৎকার! পরের রিভিশন ${toBnDigits(data.nextIntervalDays)} দিন পর।`
          : 'ঠিক আছে, শব্দটি আগামীকাল আবার রিভিশনে আসবে।'
      );
      setFlipped(false);
      if (idx + 1 < cards.length) setIdx((i) => i + 1);
    } catch {
      toast.error('সেভ করতে সমস্যা হয়েছে');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <section className="max-w-4xl mx-auto px-4 pt-6">
        <div className="rounded-3xl border border-line bg-white p-6 min-h-[260px] animate-pulse" />
      </section>
    );
  }

  if (cards.length === 0) return null;

  return (
    <section aria-label="আজকের ১০টি ভোকাবুলারি ফ্ল্যাশকার্ড" className="max-w-4xl mx-auto px-4 pt-6">
      <div className="rounded-3xl border border-[#C5A880]/60 bg-[#FFF9EE] p-5 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-primary bg-white border border-teal-200 px-2.5 py-0.5 rounded-full">
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              দৈনিক ফ্ল্যাশকার্ড · {toBnDigits(cards.length)}টি শব্দ
            </span>
            <h2 className="text-lg sm:text-xl font-black text-ink m-0 mt-1.5">
              আজকের ১০টি ভোকাবুলারি কার্ড
            </h2>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold">
            {streak !== null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-amber-800">
                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                স্ট্রিক: {toBnDigits(streak)} দিন
              </span>
            )}
            <span className="rounded-full bg-white border border-line px-3 py-1 text-ink">
              {toBnDigits(Math.max(sessionDone, Math.min(cards.length, reviewedTodayCount)))} /{' '}
              {toBnDigits(cards.length)} সম্পন্ন
            </span>
          </div>
        </div>

        {allCompleted ? (
          <div className="rounded-2xl border border-emerald-200 bg-white p-6 text-center space-y-3">
            <h3 className="text-base sm:text-lg font-black text-emerald-900 m-0">
              আজকের {toBnDigits(cards.length)}টি শব্দের ফ্ল্যাশকার্ড রিভিশন শেষ!
            </h3>
            <p className="text-xs text-muted m-0">
              {guest
                ? 'আপনার শেখার অগ্রগতি ও দৈনিক স্ট্রিক সংরক্ষণ করতে লগইন করুন।'
                : 'জানা শব্দগুলো পরের রিভিশনে ১/৩/৭/১৪ দিনের বিরতিতে এবং অজানা শব্দগুলো আগামীকাল আবার আসবে।'}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {guest && (
                <Link
                  href="/login?callbackUrl=/words"
                  className="rounded-xl bg-primary px-4 py-2 text-xs font-black text-white no-underline"
                >
                  লগইন করে সেভ করুন →
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  setDoneIds({});
                  setIdx(0);
                  setFlipped(false);
                }}
                className="rounded-xl border border-line bg-cream px-4 py-2 text-xs font-bold text-ink cursor-pointer"
              >
                আবার রিভিশন দিন
              </button>
            </div>
          </div>
        ) : current ? (
          <div className="space-y-3">
            {/* Flip card */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => setFlipped((f) => !f)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setFlipped((f) => !f);
                }
              }}
              aria-label={flipped ? 'সামনের অংশ দেখুন' : 'অর্থ দেখতে কার্ড ফ্লিপ করুন'}
              className="rounded-2xl border border-line bg-white p-6 min-h-[210px] flex flex-col justify-between cursor-pointer select-none shadow-2xs hover:border-primary transition"
            >
              <div className="flex items-center justify-between text-[11px] font-bold text-muted">
                <span>
                  শব্দ {toBnDigits(idx + 1)} / {toBnDigits(cards.length)}
                  {current.partOfSpeech ? ` · ${current.partOfSpeech}` : ''}
                </span>
                <span className="inline-flex items-center gap-1 text-primary">
                  <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                  {flipped ? 'শব্দ দেখুন' : 'অর্থ দেখতে ফ্লিপ করুন'}
                </span>
              </div>

              {!flipped ? (
                <div className="py-6 text-center space-y-2">
                  <p className="text-3xl sm:text-4xl font-black text-ink m-0 capitalize">
                    {current.word}
                  </p>
                  {current.examLabel && (
                    <span className="inline-block text-[11px] font-bold text-primary bg-primary-tint px-2.5 py-0.5 rounded-full">
                      {current.examLabel}
                    </span>
                  )}
                </div>
              ) : (
                <div className="py-3 space-y-2 text-left">
                  <p className="text-xl font-black text-primary m-0">{current.meaningBn}</p>
                  {current.meaningEn && (
                    <p className="text-xs font-semibold text-ink m-0">{current.meaningEn}</p>
                  )}
                  {current.exampleSentence && (
                    <p className="text-xs text-muted m-0 italic">“{current.exampleSentence}”</p>
                  )}
                  {current.mnemonic && (
                    <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5 m-0">
                      মনে রাখার কৌশল: {current.mnemonic}
                    </p>
                  )}
                  {(current.synonyms.length > 0 || current.antonyms.length > 0) && (
                    <p className="text-[11px] text-muted m-0">
                      {current.synonyms.length > 0 ? `Syn: ${current.synonyms.join(', ')}` : ''}
                      {current.synonyms.length > 0 && current.antonyms.length > 0 ? ' · ' : ''}
                      {current.antonyms.length > 0 ? `Ant: ${current.antonyms.join(', ')}` : ''}
                    </p>
                  )}
                </div>
              )}

              <div className="text-[11px] text-muted text-center">
                ক্লিক করে উল্টে দেখুন এবং নিচে জানি / জানি না বাছাই করুন
              </div>
            </div>

            {/* Know / Don't know buttons */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleRate(false)}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-300 bg-white px-4 py-3 text-xs sm:text-sm font-black text-rose-800 hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                জানি না (আবার দেখব)
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleRate(true)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-xs sm:text-sm font-black text-white border-none hover:bg-primary-dark cursor-pointer"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                জানি (আয়ত্ত হয়েছে)
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}

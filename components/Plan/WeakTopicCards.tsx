'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, PlayCircle, RotateCcw, Target } from 'lucide-react';
import { toBnDigits } from '@/lib/bn-digits';
import { trackGa4Event } from '@/lib/analytics/ga4';

export interface WeakTopicCardItem {
  topicCanonical?: string;
  topicKey: string;
  subjectKey: string;
  categorySlug: string;
  labelBn: string;
  total: number;
  correct: number;
  wrong: number;
  accuracy: number;
  mistakeCount: number;
  noteHref: string;
  practiceHref: string;
}

interface Props {
  cards?: WeakTopicCardItem[];
  sessionItems?: Array<{
    topicCanonical?: string | null;
    topic?: string | null;
    subjectCanonical?: string | null;
    topicKey?: string | null;
    subjectKey?: string | null;
    isCorrect: boolean | null;
  }>;
  exam?: string;
  titleBn?: string;
}

export default function WeakTopicCards({
  cards: initialCards,
  sessionItems,
  exam,
  titleBn = 'আপনার দুর্বল টপিকের ব্যক্তিগত পরিকল্পনা',
}: Props) {
  const [cards, setCards] = useState<WeakTopicCardItem[]>(initialCards || []);
  const [guest, setGuest] = useState(false);

  useEffect(() => {
    if (initialCards && initialCards.length > 0) {
      setCards(initialCards);
      return;
    }
    if (!sessionItems || sessionItems.length === 0) return;
    let alive = true;
    fetch('/api/me/plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: sessionItems, exam }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!alive || !json?.success) return;
        setCards(json.cards || []);
        setGuest(Boolean(json.guest));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [initialCards, sessionItems, exam]);

  useEffect(() => {
    if (cards.length > 0) {
      trackGa4Event('plan_view', { source: 'post_test_cards', topics: cards.length });
    }
  }, [cards.length]);

  if (!cards || cards.length === 0) return null;

  return (
    <section
      aria-label={titleBn}
      className="rounded-3xl border border-teal-200 bg-white p-5 sm:p-6 shadow-xs space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-primary bg-primary-tint border border-teal-200 px-2.5 py-0.5 rounded-full">
            <Target className="w-3.5 h-3.5" aria-hidden="true" />
            ভুলের ভিত্তিতে পরবর্তী পদক্ষেপ
          </span>
          <h3 className="text-base sm:text-lg font-black text-ink m-0 mt-1.5">{titleBn}</h3>
        </div>
        <Link
          href="/dashboard"
          className="text-xs font-bold text-primary hover:underline no-underline"
        >
          আজকের পরিকল্পনা দেখুন →
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <article
            key={`${c.categorySlug}-${c.topicKey}`}
            className="rounded-2xl border border-line bg-cream p-4 flex flex-col justify-between gap-3"
          >
            <div>
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold mb-1">
                <span className="text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
                  ভুল {toBnDigits(c.wrong)} / {toBnDigits(c.total)}টি
                </span>
                <span className="text-muted">সঠিকতা {toBnDigits(c.accuracy)}%</span>
              </div>
              <h4 className="text-sm font-black text-ink m-0 leading-snug">{c.labelBn}</h4>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex flex-wrap gap-2">
                <Link
                  href={c.noteHref}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-line px-3 py-1.5 font-bold text-ink no-underline hover:border-primary"
                >
                  <BookOpen className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  নোট পড়ুন
                </Link>
                <Link
                  href={c.practiceHref}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-1.5 font-black text-white no-underline hover:bg-primary-dark"
                >
                  <PlayCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  ১০ প্রশ্নের প্র্যাকটিস
                </Link>
              </div>
              <Link
                href="/mistakes"
                className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 no-underline hover:underline"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                ভুল রিভিশন বাকি: {toBnDigits(c.mistakeCount)}টি
              </Link>
            </div>
          </article>
        ))}
      </div>

      {guest && (
        <p className="text-[11px] text-muted m-0">
          আপনার ব্যক্তিগত পরিকল্পনা ও দুর্বল টপিকের অগ্রগতি স্থায়ীভাবে সেভ রাখতে{' '}
          <Link href="/login" className="font-bold text-primary underline">
            লগইন করুন
          </Link>
          ।
        </p>
      )}
    </section>
  );
}

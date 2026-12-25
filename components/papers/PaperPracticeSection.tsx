'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, Play, RotateCcw, XCircle } from 'lucide-react';
import { toBnDigits } from '@/lib/bn-digits';
import WeakTopicCards from '@/components/Plan/WeakTopicCards';

interface PaperQuestion {
  sourceId: string;
  question: string;
  options: string[];
  correctAnswer: string;
  explanation?: string;
  explanationBn?: string;
  subjectCanonical?: string;
  topicCanonical?: string;
}

interface Props {
  questions: PaperQuestion[];
  examSlug: string;
  title: string;
}

const LETTERS = ['ক', 'খ', 'গ', 'ঘ'];

export default function PaperPracticeSection({ questions, examSlug, title }: Props) {
  const [active, setActive] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const playable = useMemo(
    () => questions.filter((q) => Array.isArray(q.options) && q.options.length >= 2).slice(0, 20),
    [questions]
  );

  const sessionItems = useMemo(() => {
    if (!submitted) return [];
    return playable.map((q) => {
      const sel = answers[q.sourceId];
      const hasSel = Number.isInteger(sel) && sel >= 0;
      const isCorrect = hasSel ? q.options[sel] === q.correctAnswer : null;
      return {
        topicCanonical: q.topicCanonical || '',
        subjectCanonical: q.subjectCanonical || '',
        isCorrect,
      };
    });
  }, [submitted, playable, answers]);

  if (playable.length === 0) return null;

  const correctCount = sessionItems.filter((x) => x.isCorrect === true).length;
  const wrongCount = sessionItems.filter((x) => x.isCorrect === false).length;

  return (
    <section className="rounded-2xl border border-[#C5A880]/60 bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-black text-[#1A2E2A] m-0">
            {title} — নিজেকে যাচাই করুন
          </h2>
          <p className="text-xs text-[#1A2E2A]/70 m-0 mt-0.5">
            প্রশ্নপত্রে {toBnDigits(playable.length)}টি প্রশ্ন সমাধান করে দুর্বল টপিকের ব্যক্তিগত পরিকল্পনা দেখুন।
          </p>
        </div>

        {!active ? (
          <button
            type="button"
            onClick={() => {
              setActive(true);
              setSubmitted(false);
              setAnswers({});
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B5A54] px-4 py-2 text-xs font-black text-white border-none cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            প্র্যাকটিস শুরু করুন
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setActive(false);
              setSubmitted(false);
              setAnswers({});
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-[#1A2E2A] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            বন্ধ করুন
          </button>
        )}
      </div>

      {active && (
        <div className="space-y-4">
          {!submitted ? (
            <>
              <div className="space-y-3">
                {playable.map((q, idx) => {
                  const chosen = answers[q.sourceId] ?? -1;
                  return (
                    <div
                      key={q.sourceId}
                      className="rounded-xl border border-stone-200 bg-[#FAF8F3] p-4 space-y-2"
                    >
                      <p className="text-sm font-bold text-[#1A2E2A] m-0">
                        {toBnDigits(idx + 1)}. {q.question}
                      </p>
                      <div className="grid sm:grid-cols-2 gap-2">
                        {q.options.map((opt, oi) => (
                          <button
                            key={oi}
                            type="button"
                            onClick={() =>
                              setAnswers((prev) => ({
                                ...prev,
                                [q.sourceId]: prev[q.sourceId] === oi ? -1 : oi,
                              }))
                            }
                            className={`text-left rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer ${
                              chosen === oi
                                ? 'border-[#0B5A54] bg-[#0B5A54]/10 font-bold text-[#0B5A54]'
                                : 'border-stone-200 bg-white text-[#1A2E2A]'
                            }`}
                          >
                            {LETTERS[oi] || toBnDigits(oi + 1)}. {opt}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setSubmitted(true)}
                className="rounded-xl bg-[#0B5A54] px-5 py-2.5 text-sm font-black text-white border-none cursor-pointer"
              >
                ফলাফল ও দুর্বল টপিক দেখুন
              </button>
            </>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-emerald-950">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  সঠিক: {toBnDigits(correctCount)}টি
                </span>
                <span className="inline-flex items-center gap-1.5 text-rose-800">
                  <XCircle className="w-4 h-4 text-rose-700" aria-hidden="true" />
                  ভুল: {toBnDigits(wrongCount)}টি
                </span>
              </div>

              <WeakTopicCards
                sessionItems={sessionItems}
                exam={examSlug}
                titleBn="এই প্রশ্নপত্র থেকে আপনার দুর্বল টপিক"
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}

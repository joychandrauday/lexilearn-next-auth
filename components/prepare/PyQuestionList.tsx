'use client';

import React, { useState } from 'react';
import { toBnDigits } from '../../lib/bn-digits';
import { askOwlAI } from '../../lib/ai/page-context';

export interface HubQuestion {
  sourceId: string;
  question: string;
  options: string[];
  examTags: string[];
  exam: string | null;
  year: number | null;
  isPractice: boolean;
  repeatCount: number;
}

interface CheckResult {
  isCorrect: boolean | null;
  correctIndex: number;
  answerIndex: number;
  correctAnswer: string;
  explanationBn: string;
}

const LETTERS = ['ক', 'খ', 'গ', 'ঘ', 'ঙ'];

/**
 * Previous-year questions with hidden answers.
 * Tapping an option (or "উত্তর দেখো") checks server-side via /api/tests/check —
 * the correct answer is never in the page payload.
 */
export default function PyQuestionList({ questions }: { questions: HubQuestion[] }) {
  const [results, setResults] = useState<Record<string, CheckResult>>({});
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [errorId, setErrorId] = useState<string | null>(null);

  const check = async (q: HubQuestion, selectedIndex: number) => {
    if (results[q.sourceId] || loadingId === q.sourceId) return;
    setLoadingId(q.sourceId);
    setErrorId(null);
    if (selectedIndex >= 0) setSelected((p) => ({ ...p, [q.sourceId]: selectedIndex }));
    try {
      const res = await fetch('/api/tests/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sourceId: q.sourceId, selectedIndex }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || 'যাচাই করা যায়নি');
      setResults((p) => ({ ...p, [q.sourceId]: json as CheckResult }));
    } catch {
      setErrorId(q.sourceId);
    } finally {
      setLoadingId(null);
    }
  };

  if (!questions.length) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
        <p className="m-0 font-bold text-slate-800">এই টপিক থেকে এখনো কোনো প্রকাশযোগ্য প্রশ্ন পাওয়া যায়নি</p>
        <p className="m-0 mt-1 text-xs text-slate-500">প্রশ্নব্যাংকে নতুন পেপার যুক্ত হলে এখানে দেখা যাবে।</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {questions.map((q, idx) => {
        const result = results[q.sourceId];
        const picked = selected[q.sourceId];
        return (
          <article key={q.sourceId} className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="text-[11px] font-bold text-slate-400">প্রশ্ন {toBnDigits(idx + 1)}</span>
              {q.isPractice ? (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                  অনুশীলনী প্রশ্ন
                </span>
              ) : (
                q.exam && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#0F766E]/10 text-[#0F766E] border border-[#0F766E]/20">
                    {q.exam}
                    {q.year ? ` (${toBnDigits(q.year)})` : ''}
                  </span>
                )
              )}
              {!q.isPractice && q.examTags.length > 1 && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#C5A880]/20 text-[#7a5f36] border border-[#C5A880]/40">
                  আরও {toBnDigits(q.examTags.length - 1)} বার এসেছে
                </span>
              )}
            </div>

            <h3 className="m-0 text-[15px] sm:text-base font-bold text-slate-900 leading-relaxed">{q.question}</h3>

            <div className="grid sm:grid-cols-2 gap-2 mt-3">
              {q.options.map((opt, oi) => {
                let cls =
                  'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800';
                if (result) {
                  if (oi === result.correctIndex) cls = 'border-[#0F766E] bg-[#0F766E]/10 text-slate-900 font-bold';
                  else if (picked === oi && result.isCorrect === false)
                    cls = 'border-rose-400 bg-rose-50 text-rose-900 font-bold';
                  else cls = 'border-slate-100 bg-slate-50 text-slate-400';
                }
                return (
                  <button
                    key={oi}
                    type="button"
                    disabled={Boolean(result) || loadingId === q.sourceId}
                    onClick={() => check(q, oi)}
                    className={`text-left text-sm px-3 py-2.5 rounded-xl border transition ${cls} flex items-center gap-2`}
                  >
                    <span className="w-5 h-5 shrink-0 rounded-full border border-current text-[11px] font-bold flex items-center justify-center">
                      {LETTERS[oi] || toBnDigits(oi + 1)}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>

            {!result ? (
              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => check(q, -1)}
                  disabled={loadingId === q.sourceId}
                  className="text-xs font-bold text-[#0F766E] hover:underline disabled:opacity-50"
                >
                  {loadingId === q.sourceId ? 'যাচাই হচ্ছে…' : 'উত্তর দেখো'}
                </button>
                {errorId === q.sourceId && (
                  <span className="ml-2 text-xs text-rose-600">আবার চেষ্টা করো</span>
                )}
              </div>
            ) : (
              <div
                className={`mt-3 rounded-xl border px-3.5 py-3 text-sm ${
                  result.isCorrect === false
                    ? 'border-rose-200 bg-rose-50 text-rose-950'
                    : 'border-[#C5A880]/50 bg-[#C5A880]/10 text-slate-800'
                }`}
              >
                <p className="m-0 font-bold text-xs">
                  {result.isCorrect === true
                    ? 'সঠিক উত্তর!'
                    : result.isCorrect === false
                      ? `ভুল উত্তর — সঠিক উত্তর: ${result.correctAnswer}`
                      : `সঠিক উত্তর: ${result.correctAnswer}`}
                </p>
                {result.explanationBn && (
                  <p className="m-0 mt-1.5 text-slate-700 leading-relaxed text-[13px]">{result.explanationBn}</p>
                )}
                <button
                  type="button"
                  onClick={() =>
                    askOwlAI({
                      prompt: `এই বিগত প্রশ্নটির সঠিক উত্তর এবং অন্যান্য অপশনগুলো কেন ভুল/ফাঁদ তা সহজভাবে বুঝিয়ে দিন:\n\nপ্রশ্ন: ${q.question}`,
                      context: {
                        surface: 'test_review',
                        entity: {
                          type: 'mcq',
                          id: q.sourceId,
                          title: q.question.slice(0, 120),
                          question: q.question,
                          options: q.options,
                          userSelected: picked !== undefined ? q.options[picked] : undefined,
                          correctAnswer: result.correctAnswer,
                          explanation: result.explanationBn,
                          isRevealed: true,
                        },
                      },
                    })
                  }
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-50 cursor-pointer"
                >
                  Owl AI দিয়ে বিস্তারিত বুঝুন →
                </button>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

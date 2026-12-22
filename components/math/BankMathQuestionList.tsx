'use client';

import React, { useState } from 'react';
import type { BankMathQuestion } from '../../lib/bank-math';
import { toBnDigits } from '../../lib/bn-digits';
import { ALLIGATION_DIAGRAMS } from '../../lib/bank-math';
import SolutionText, { AlligationDiagram } from './SolutionText';

function Options({
  options,
  answerKey,
  revealed,
}: {
  options: Record<string, string>;
  answerKey: string | null;
  revealed: boolean;
}) {
  const entries = Object.entries(options);
  if (!entries.length) return null;
  return (
    <ul className="m-0 mt-3 grid gap-2 p-0 sm:grid-cols-2" style={{ listStyle: 'none' }}>
      {entries.map(([key, value]) => {
        const correct = revealed && answerKey === key;
        return (
          <li
            key={key}
            className={
              correct
                ? 'rounded-lg border border-[#0F766E] bg-teal-50 px-3 py-2 text-sm font-bold text-[#0F766E]'
                : 'rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700'
            }
          >
            <span className="mr-2 font-black uppercase">{key}.</span>
            {value}
            {correct ? ' ✓' : ''}
          </li>
        );
      })}
    </ul>
  );
}

function QuestionCard({ q, topicSlug }: { q: BankMathQuestion; topicSlug?: string }) {
  const [revealed, setRevealed] = useState(false);
  const hasAnswer = Boolean(q.answer || q.solution);
  return (
    <article className="rounded-2xl border border-slate-200 bg-[#FFF8EC] p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-[#0F766E] px-2.5 py-0.5 text-xs font-black text-white">
          প্রশ্ন {toBnDigits(q.n)}
        </span>
        {q.exam && (
          <span className="rounded-full border border-[#C5A880] bg-white px-2.5 py-0.5 text-xs font-bold text-slate-700">
            পরীক্ষায় এসেছে: {q.exam}
          </span>
        )}
      </div>
      <p className="m-0 mt-3 text-[15px] font-semibold leading-relaxed text-slate-900">{q.question}</p>
      <Options options={q.options} answerKey={q.answer} revealed={revealed} />

      {q.variant && (
        <div className="mt-4 rounded-xl border border-dashed border-[#C5A880] bg-white p-3 sm:p-4">
          <p className="m-0 text-xs font-black text-[#0F766E]">
            সংখ্যা বদলে পরীক্ষায় এসেছে{q.variant.exam ? `: ${q.variant.exam}` : ''}
          </p>
          <p className="m-0 mt-2 text-sm font-semibold leading-relaxed text-slate-800">
            {q.variant.question}
          </p>
          <Options options={q.variant.options} answerKey={null} revealed={false} />
          {revealed && q.variant.answer && (
            <p className="m-0 mt-2 text-sm font-bold text-[#0F766E]">উত্তর: {q.variant.answer}</p>
          )}
        </div>
      )}

      {hasAnswer && (
        <button
          type="button"
          onClick={() => setRevealed((v) => !v)}
          className="mt-4 rounded-full bg-[#0F766E] px-4 py-1.5 text-sm font-bold text-white"
        >
          {revealed ? 'উত্তর লুকাও' : 'উত্তর দেখো'}
        </button>
      )}
      {revealed && q.answer && (
        <p className="m-0 mt-3 text-sm font-bold text-[#0F766E]">
          সঠিক উত্তর: {q.answer.toUpperCase()}
          {q.options[q.answer] ? ` — ${q.options[q.answer]}` : ''}
        </p>
      )}
      {revealed && q.solution && (
        <div className="mt-3 rounded-xl bg-white p-3 sm:p-4">
          <p className="m-0 text-xs font-black text-slate-500">সমাধান</p>
          <div className="mt-1">
            <SolutionText text={q.solution} />
            {topicSlug === 'alligation-or-mixture' && ALLIGATION_DIAGRAMS[q.n] && (
              <AlligationDiagram data={ALLIGATION_DIAGRAMS[q.n]} />
            )}
          </div>
        </div>
      )}
    </article>
  );
}

export default function BankMathQuestionList({ questions, topicSlug }: { questions: BankMathQuestion[]; topicSlug?: string }) {
  const [onlyExam, setOnlyExam] = useState(false);
  const shown = onlyExam ? questions.filter((q) => q.exam || q.variant) : questions;
  return (
    <div>
      <label className="mb-4 flex cursor-pointer items-center gap-2 text-sm font-bold text-slate-700">
        <input
          type="checkbox"
          checked={onlyExam}
          onChange={(e) => setOnlyExam(e.target.checked)}
          className="h-4 w-4 accent-[#0F766E]"
        />
        শুধু পরীক্ষায় আসা প্রশ্ন দেখাও ({toBnDigits(shown.length)}টি)
      </label>
      <div className="grid gap-4">
        {shown.map((q) => (
          <QuestionCard key={q.n} q={q} topicSlug={topicSlug} />
        ))}
      </div>
    </div>
  );
}

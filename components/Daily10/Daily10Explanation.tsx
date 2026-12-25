'use client';

import React from 'react';

export interface CheckFeedback {
  isCorrect: boolean;
  correctIndex: number;
  correctAnswer: string;
  explanation: string;
}

export default function Daily10Explanation({ feedback }: { feedback: CheckFeedback }) {
  return (
    <div
      className={`rounded-xl border p-3 text-xs space-y-1 ${
        feedback.isCorrect
          ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
          : 'bg-rose-50/70 border-rose-200 text-rose-950'
      }`}
    >
      <p className="font-black m-0">
        {feedback.isCorrect ? 'সঠিক উত্তর!' : 'ভুল উত্তর'} — সঠিক: {feedback.correctAnswer}
      </p>
      {feedback.explanation ? (
        <p className="m-0 text-slate-700 leading-relaxed">
          <span className="font-bold">ব্যাখ্যা: </span>
          {feedback.explanation}
        </p>
      ) : null}
    </div>
  );
}

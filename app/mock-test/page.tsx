'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { Button, Progress, Tag, Modal, Card } from 'antd';
import axios from 'axios';
import { MOCK_META, MOCK_QUESTIONS, type MockQuestion } from '../../lib/mock-tests/bcs-prelim-practice-1';

type OptKey = 'a' | 'b' | 'c' | 'd';
const OPT_KEYS: OptKey[] = ['a', 'b', 'c', 'd'];
const OPT_LABELS: Record<OptKey, string> = { a: 'ক', b: 'খ', c: 'গ', d: 'ঘ' };

export default function MockTestPage() {
  const { data: session } = useSession();
  const [started, setStarted] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, OptKey>>({});
  const [timeLeft, setTimeLeft] = useState(MOCK_META.durationMinutes * 60);
  const [savedMistakes, setSavedMistakes] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const total = MOCK_QUESTIONS.length;
  const answeredCount = Object.keys(answers).length;

  const result = useMemo(() => {
    if (!submitted) return null;
    let correct = 0;
    let wrong = 0;
    const bySection: Record<string, { correct: number; wrong: number; blank: number; total: number }> = {};
    MOCK_QUESTIONS.forEach((q, i) => {
      const s = bySection[q.section] || { correct: 0, wrong: 0, blank: 0, total: 0 };
      s.total += 1;
      const picked = answers[i];
      if (!picked) s.blank += 1;
      else if (picked === q.answer) { s.correct += 1; correct += 1; }
      else { s.wrong += 1; wrong += 1; }
      bySection[q.section] = s;
    });
    const blank = total - correct - wrong;
    const score = correct * 1 - wrong * MOCK_META.negativeMarking;
    return { correct, wrong, blank, score, bySection };
  }, [submitted, answers, total]);

  // Countdown — auto-submits at 0
  useEffect(() => {
    if (!started || submitted) return;
    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          setSubmitted(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [started, submitted]);

  // Save wrong answers to the Mistake Vault (logged-in users only)
  useEffect(() => {
    if (!submitted || savedMistakes || !session?.user?.email) return;
    setSavedMistakes(true);
    MOCK_QUESTIONS.forEach((q, i) => {
      const picked = answers[i];
      if (picked && picked !== q.answer) {
        axios
          .post('/api/user/mistakes', {
            userEmail: session.user.email,
            wordOrTitle: q.question,
            correctMeaning: `${q.answerText} (${q.topic})`,
            userFailedAnswer: q.options[picked],
            exam: q.source,
            itemType: 'mcq',
          })
          .catch(() => {});
      }
    });
    // Unified progress: one Attempt row per question (weakness diagnosis).
    axios
      .post('/api/user/attempts', {
        source: 'mock',
        items: MOCK_QUESTIONS.map((q, i) => {
          const picked = answers[i];
          return {
            subject: 'mock',
            topic: q.topic || '',
            isCorrect: picked !== undefined && picked === q.answer,
          };
        }),
      })
      .catch(() => {});
    axios
      .post('/api/user/progress', {
        userEmail: session.user.email,
        xpEarned: 20,
        reviewCompleted: false,
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submitted]);

  const mm = String(Math.floor(timeLeft / 60)).padStart(2, '0');
  const ss = String(timeLeft % 60).padStart(2, '0');
  const lowTime = timeLeft <= 5 * 60;

  const handleSubmit = () => {
    Modal.confirm({
      title: 'মক টেস্ট জমা দেবেন?',
      content: `${answeredCount}/${total}টি প্রশ্নের উত্তর দিয়েছেন। বাকিগুলো খালি থাকবে। ভুল উত্তরে −০.২৫ নম্বর কাটা হবে।`,
      okText: 'জমা দিন',
      cancelText: 'আরও দেখি',
      onOk: () => setSubmitted(true),
    });
  };

  const current: MockQuestion | undefined = MOCK_QUESTIONS[currentIndex];

  // ---------------- Start screen ----------------
  if (!started) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-800 pb-20">
        <div className="max-w-3xl mx-auto px-4 pt-10">
          <Card className="rounded-3xl shadow-sm border border-slate-200">
            <Tag color="teal">প্র্যাকটিস মক</Tag>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mt-3">{MOCK_META.title}</h1>
            <p className="text-sm text-slate-500 mt-2">{MOCK_META.subtitle}</p>
            <div className="grid grid-cols-3 gap-3 mt-6 text-center">
              <div className="bg-slate-50 rounded-2xl p-3">
                <div className="text-xl font-black text-slate-900">{MOCK_META.totalQuestions}</div>
                <div className="text-xs text-slate-500">প্রশ্ন</div>
              </div>
              <div className="bg-slate-50 rounded-2xl p-3">
                <div className="text-xl font-black text-slate-900">{MOCK_META.durationMinutes} মিনিট</div>
                <div className="text-xs text-slate-500">সময়</div>
              </div>
              <div className="bg-slate-50 rounded-2xl p-3">
                <div className="text-xl font-black text-slate-900">−০.২৫</div>
                <div className="text-xs text-slate-500">ভুলে নেগেটিভ</div>
              </div>
            </div>
            <div className="mt-6 space-y-2">
              {MOCK_META.sections.map((s) => (
                <div key={s.key} className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-sm font-bold text-slate-700">{s.label}</span>
                  <span className="text-sm text-slate-500">{s.count}টি প্রশ্ন</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-2xl p-3 mt-5">
              এটি পূর্ণাঙ্গ বিসিএস প্রিলিমিনারি মক নয় — এতে বাংলা ও সাধারণ জ্ঞান নেই, কারণ মডেল
              টেস্ট ইঞ্জিনে এখনো সেই বিষয়গুলোর প্রশ্ন নেই। সব প্রশ্ন Joy-এর নিজের মডেল টেস্ট
              ইঞ্জিন থেকে নেওয়া; কোনো প্রশ্ন নতুন করে বানানো হয়নি।
            </p>
            <Button
              type="primary"
              size="large"
              className="w-full mt-5 !bg-teal-600 hover:!bg-teal-700"
              onClick={() => setStarted(true)}
            >
              মক টেস্ট শুরু করুন
            </Button>
            <p className="text-center text-xs text-slate-400 mt-3">
              ভুল উত্তরগুলো স্বয়ংক্রিয়ভাবে আপনার <Link href="/mistakes" className="text-teal-700 font-bold">Mistake Vault</Link>-এ যাবে (লগইন থাকলে)।
            </p>
          </Card>
        </div>
      </div>
    );
  }

  // ---------------- Results ----------------
  if (submitted && result) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-800 pb-20">
        <div className="max-w-3xl mx-auto px-4 pt-8 space-y-5">
          <Card className="rounded-3xl shadow-sm border border-slate-200 text-center">
            <h1 className="text-2xl font-black text-slate-900 m-0">ফলাফল</h1>
            <p className="text-slate-500 text-sm mt-1">{MOCK_META.title}</p>
            <div className="text-4xl font-black text-teal-700 mt-4">
              {result.score.toFixed(2)} <span className="text-lg text-slate-400">/ {total}</span>
            </div>
            <div className="flex justify-center gap-2 mt-4 flex-wrap">
              <Tag color="green">সঠিক: {result.correct}</Tag>
              <Tag color="red">ভুল: {result.wrong} (−{(result.wrong * MOCK_META.negativeMarking).toFixed(2)})</Tag>
              <Tag color="default">খালি: {result.blank}</Tag>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-5 text-left">
              {Object.entries(result.bySection).map(([sec, s]) => (
                <div key={sec} className="bg-slate-50 rounded-2xl p-3">
                  <div className="text-xs font-black text-slate-700">{sec}</div>
                  <div className="text-sm mt-1">
                    <span className="text-green-700 font-bold">{s.correct}✓</span>{' '}
                    <span className="text-red-600 font-bold">{s.wrong}✗</span>{' '}
                    <span className="text-slate-400">{s.blank} খালি</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-2 justify-center mt-5 flex-wrap">
              <Link href="/mistakes">
                <Button>ভুলগুলো দেখুন (Mistake Vault)</Button>
              </Link>
              <Button type="primary" className="!bg-teal-600 hover:!bg-teal-700" onClick={() => window.location.reload()}>
                আবার দিন
              </Button>
            </div>
          </Card>

          <h2 className="text-lg font-black text-slate-900">প্রশ্নভিত্তিক ব্যাখ্যা</h2>
          {MOCK_QUESTIONS.map((q, i) => {
            const picked = answers[i];
            const isCorrect = picked === q.answer;
            return (
              <Card key={q.id} className="rounded-3xl border border-slate-200 shadow-xs">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold text-slate-900 m-0">
                    {i + 1}. {q.question}
                  </p>
                  <Tag color={isCorrect ? 'green' : picked ? 'red' : 'default'}>
                    {isCorrect ? 'সঠিক' : picked ? 'ভুল' : 'খালি'}
                  </Tag>
                </div>
                <p className="text-xs text-slate-400 mt-1">{q.section} · {q.topic} · উৎস: {q.source}</p>
                <div className="mt-3 space-y-1.5">
                  {OPT_KEYS.map((k) => (
                    <div
                      key={k}
                      className={`text-sm rounded-xl px-3 py-2 border ${
                        k === q.answer
                          ? 'bg-green-50 border-green-300 text-green-800 font-bold'
                          : k === picked
                            ? 'bg-red-50 border-red-300 text-red-800'
                            : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      {OPT_LABELS[k]}. {q.options[k]}
                      {k === q.answer ? ' ✓ সঠিক উত্তর' : k === picked ? ' — আপনার উত্তর' : ''}
                    </div>
                  ))}
                </div>
                <div className="bg-teal-50 border border-teal-100 rounded-2xl p-3 mt-3">
                  <p className="text-sm font-bold text-teal-900 m-0">{q.concept}</p>
                  {q.steps.map((s, si) => (
                    <p key={si} className="text-sm text-teal-800 mt-1.5 m-0 leading-relaxed">{s}</p>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    );
  }

  // ---------------- Exam ----------------
  if (!current) return null;
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 pb-20">
      {/* Pinned timer + progress */}
      <div className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 shadow-xs">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className={`text-lg font-black tabular-nums ${lowTime ? 'text-red-600' : 'text-slate-900'}`}>
              {mm}:{ss}
            </span>
            <span className="text-xs text-slate-500">বাকি</span>
          </div>
          <div className="flex-1 max-w-xs">
            <Progress percent={Math.round((answeredCount / total) * 100)} size="small" showInfo={false} strokeColor="#0d9488" />
          </div>
          <span className="text-xs font-bold text-slate-600 whitespace-nowrap">
            {answeredCount}/{total} উত্তর
          </span>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 pt-6 space-y-4">
        {/* Question palette */}
        <div className="bg-white rounded-2xl border border-slate-200 p-3 flex flex-wrap gap-1.5">
          {MOCK_QUESTIONS.map((q, i) => (
            <button
              key={q.id}
              type="button"
              onClick={() => setCurrentIndex(i)}
              className={`w-8 h-8 rounded-lg text-xs font-bold border transition ${
                i === currentIndex
                  ? 'bg-teal-600 text-white border-teal-600'
                  : answers[i]
                    ? 'bg-teal-50 text-teal-800 border-teal-300'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-teal-300'
              }`}
            >
              {i + 1}
            </button>
          ))}
        </div>

        {/* Question card */}
        <Card className="rounded-3xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-2 flex-wrap">
            <Tag color="teal">{current.section}</Tag>
            <Tag>{current.topic}</Tag>
            <span className="text-xs text-slate-400 ml-auto">প্রশ্ন {currentIndex + 1} / {total}</span>
          </div>
          <p className="text-base sm:text-lg font-bold text-slate-900 leading-relaxed mt-3">{current.question}</p>
          <div className="space-y-2 mt-4">
            {OPT_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setAnswers((prev) => ({ ...prev, [currentIndex]: k }))}
                className={`w-full text-left rounded-2xl px-4 py-3 border text-sm transition ${
                  answers[currentIndex] === k
                    ? 'bg-teal-50 border-teal-500 text-teal-900 font-bold shadow-xs'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-teal-300'
                }`}
              >
                <span className="font-black mr-2">{OPT_LABELS[k]}.</span> {current.options[k]}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-400 mt-3">উৎস: {current.source}</p>
        </Card>

        <div className="flex items-center justify-between gap-2">
          <Button disabled={currentIndex === 0} onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}>
            ← আগেরটি
          </Button>
          {currentIndex < total - 1 ? (
            <Button type="primary" className="!bg-teal-600 hover:!bg-teal-700" onClick={() => setCurrentIndex((i) => Math.min(total - 1, i + 1))}>
              পরেরটি →
            </Button>
          ) : (
            <Button type="primary" danger onClick={handleSubmit}>
              জমা দিন
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

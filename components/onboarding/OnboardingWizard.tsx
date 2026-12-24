'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button, Spin } from 'antd';
import { CheckCircle2, ArrowRight, Bell, Target, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { toBnDigits } from '@/lib/bn-digits';
import { trackGa4Event } from '@/lib/analytics/ga4';

interface QuestionItem {
  sourceId: string;
  question: string;
  options: string[];
  topic: string;
}

const REMINDER_TIMES = [
  { value: '08:00', label: 'সকাল ৮:০০' },
  { value: '14:00', label: 'দুপুর ২:০০' },
  { value: '20:00', label: 'রাত ৮:০০ (প্রস্তাবিত)' },
  { value: '21:30', label: 'রাত ৯:৩০' },
];

export default function OnboardingWizard() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [exams, setExams] = useState<Array<{ id: string; labelBn: string; subtitleBn?: string }>>([]);
  const [selectedExamId, setSelectedExamId] = useState('bcs');
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [diagnosticResult, setDiagnosticResult] = useState<any>(null);

  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [timeDhaka, setTimeDhaka] = useState('20:00');
  const [channels, setChannels] = useState({ email: true, telegram: false, inApp: true });
  const [telegramBotUsername, setTelegramBotUsername] = useState('');
  const [telegramLinkToken, setTelegramLinkToken] = useState('');

  useEffect(() => {
    fetch('/api/onboarding')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success) {
          setExams(json.exams || []);
          setQuestions(json.questions || []);
          setTelegramBotUsername(json.telegramBotUsername || '');
          setTelegramLinkToken(json.telegramLinkToken || '');
          if (json.diagnosticResult) setDiagnosticResult(json.diagnosticResult);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSelectExam = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'select_exam', examId: selectedExamId }),
      });
      const json = await res.json();
      if (json?.success) {
        setQuestions(json.questions || []);
        setQIdx(0);
        setAnswers({});
        setStep(2);
      } else {
        toast.error(json?.error || 'পরীক্ষা নির্বাচন করা যায়নি');
      }
    } catch {
      toast.error('নেটওয়ার্ক সমস্যা হয়েছে, আবার চেষ্টা করুন');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitDiagnostic = async () => {
    setSaving(true);
    try {
      const payload = questions.map((q) => ({
        sourceId: q.sourceId,
        selectedIndex: answers[q.sourceId] ?? -1,
      }));
      const res = await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submit_diagnostic',
          examId: selectedExamId,
          answers: payload,
        }),
      });
      const json = await res.json();
      if (json?.success) {
        setDiagnosticResult(json.diagnosticResult);
        setStep(3);
      } else {
        toast.error(json?.error || 'ফলাফল সংরক্ষণ করা যায়নি');
      }
    } catch {
      toast.error('নেটওয়ার্ক সমস্যা হয়েছে, আবার চেষ্টা করুন');
    } finally {
      setSaving(false);
    }
  };

  const handleFinishReminders = async (optIn: boolean) => {
    setSaving(true);
    try {
      const res = await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_reminders',
          enabled: optIn,
          timeDhaka,
          channels,
        }),
      });
      const json = await res.json();
      if (json?.success) {
        if (optIn) {
          trackGa4Event('reminder_optin', {
            source: 'onboarding',
            time_dhaka: timeDhaka,
          });
        }
        trackGa4Event('onboarding_complete', {
          exam: selectedExamId,
          reminder_opt_in: optIn,
        });
        toast.success('আপনার প্রস্তুতি প্রোফাইল সেটআপ সম্পন্ন হয়েছে!');
        router.push('/dashboard');
      }
    } catch {
      toast.error('সেভ করা যায়নি, আবার চেষ্টা করুন');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spin size="large" />
      </div>
    );
  }

  const currentQ = questions[qIdx];

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="mb-6 flex items-center justify-between text-xs font-bold text-slate-500">
        <span>ধাপ {toBnDigits(step)} / {toBnDigits(4)}</span>
        <Link href="/dashboard" className="text-[#0F766E] hover:underline">
          এখন স্কিপ করুন →
        </Link>
      </div>

      <div className="rounded-3xl border border-[#E7DFD0] bg-white p-6 sm:p-8 shadow-sm">
        {step === 1 && (
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#FAF8F3] px-3 py-1 text-xs font-bold text-[#0F766E]">
              <Target className="h-3.5 w-3.5" /> লক্ষ্য নির্ধারণ
            </div>
            <h1 className="m-0 text-2xl font-black text-slate-900">
              আপনি কোন পরীক্ষার প্রস্তুতি নিচ্ছেন?
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              আপনার লক্ষ্য অনুযায়ী ১০টি প্রশ্নের একটি ছোট ডায়াগনস্টিক কুইজ তৈরি করা হবে।
            </p>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {exams.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => setSelectedExamId(ex.id)}
                  className={`rounded-2xl border p-4 text-left transition cursor-pointer ${
                    selectedExamId === ex.id
                      ? 'border-[#0F766E] bg-emerald-50/60 ring-1 ring-[#0F766E]'
                      : 'border-slate-200 bg-white hover:border-[#0F766E]/50'
                  }`}
                >
                  <div className="font-bold text-slate-900">{ex.labelBn}</div>
                  {ex.subtitleBn && (
                    <div className="mt-1 text-xs text-slate-500">{ex.subtitleBn}</div>
                  )}
                </button>
              ))}
            </div>

            <div className="mt-6 flex justify-end">
              <Button
                type="primary"
                size="large"
                loading={saving}
                onClick={handleSelectExam}
                className="bg-[#0F766E]! font-bold!"
              >
                পরবর্তী: ১০ প্রশ্নের কুইজ <ArrowRight className="ml-1 inline h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <div className="mb-3 flex items-center justify-between text-xs font-bold text-[#0F766E]">
              <span>ডায়াগনস্টিক কুইজ</span>
              <span>
                প্রশ্ন {toBnDigits(qIdx + 1)} / {toBnDigits(questions.length || 10)}
              </span>
            </div>

            {currentQ ? (
              <>
                <h2 className="m-0 text-lg font-bold text-slate-900 leading-snug">
                  {currentQ.question}
                </h2>
                <div className="mt-4 space-y-2.5">
                  {currentQ.options.map((opt, idx) => {
                    const picked = answers[currentQ.sourceId] === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [currentQ.sourceId]: idx }))
                        }
                        className={`w-full rounded-xl border px-4 py-3 text-left text-sm font-semibold transition cursor-pointer ${
                          picked
                            ? 'border-[#0F766E] bg-emerald-50 text-emerald-950'
                            : 'border-slate-200 bg-white text-slate-800 hover:border-[#0F766E]/50'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-6 flex items-center justify-between">
                  <Button
                    disabled={qIdx === 0}
                    onClick={() => setQIdx((i) => Math.max(0, i - 1))}
                  >
                    পূর্ববর্তী
                  </Button>
                  {qIdx < questions.length - 1 ? (
                    <Button
                      type="primary"
                      onClick={() => setQIdx((i) => i + 1)}
                      className="bg-[#0F766E]!"
                    >
                      পরবর্তী প্রশ্ন
                    </Button>
                  ) : (
                    <Button
                      type="primary"
                      loading={saving}
                      onClick={handleSubmitDiagnostic}
                      className="bg-[#0F766E]! font-bold!"
                    >
                      ফলাফল দেখুন
                    </Button>
                  )}
                </div>
              </>
            ) : (
              <div className="py-6 text-center">
                <p className="text-sm text-slate-600">ডায়াগনস্টিক প্রশ্ন পাওয়া যায়নি।</p>
                <Button type="primary" onClick={() => setStep(3)} className="bg-[#0F766E]!">
                  পরবর্তী ধাপে যান
                </Button>
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
              <Sparkles className="h-3.5 w-3.5" /> দুর্বল টপিক বিশ্লেষণ
            </div>
            <h2 className="m-0 text-2xl font-black text-slate-900">
              আপনার স্কোর: {toBnDigits(diagnosticResult?.score ?? 0)} /{' '}
              {toBnDigits(diagnosticResult?.total ?? 0)}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              ভুল উত্তরগুলো স্বয়ংক্রিয়ভাবে আপনার ভুলের খাতায় সংরক্ষিত হয়েছে, যাতে ১/৩/৭ দিন পর রিভিশন করতে পারেন।
            </p>

            {diagnosticResult?.weakTopics?.length > 0 && (
              <div className="mt-4 space-y-2">
                <div className="text-xs font-bold text-slate-500">যে টপিকগুলোতে বেশি গুরুত্ব দেবেন:</div>
                {diagnosticResult.weakTopics.map((wt: any) => (
                  <div
                    key={wt.topicKey}
                    className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/50 px-4 py-2.5 text-sm"
                  >
                    <span className="font-bold text-slate-900">{wt.labelBn}</span>
                    <span className="text-xs font-bold text-amber-800">
                      সঠিকতা {toBnDigits(wt.accuracy)}%
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 flex justify-end">
              <Button
                type="primary"
                size="large"
                onClick={() => setStep(4)}
                className="bg-[#0F766E]! font-bold!"
              >
                পরবর্তী: রিমাইন্ডার সেটআপ <ArrowRight className="ml-1 inline h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-[#0F766E]">
              <Bell className="h-3.5 w-3.5" /> দৈনিক রিমাইন্ডার (ঐচ্ছিক)
            </div>
            <h2 className="m-0 text-2xl font-black text-slate-900">
              প্রতিদিন অনুশীলনের জন্য রিমাইন্ডার নেবেন?
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              আপনার সম্মতি ছাড়া কোনো রিমাইন্ডার পাঠানো হবে না। যেকোনো সময় এক ক্লিকে বন্ধ করতে পারবেন।
            </p>

            <label className="mt-4 flex items-center gap-3 rounded-2xl border border-slate-200 p-4 cursor-pointer">
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
                className="h-4 w-4 accent-[#0F766E]"
              />
              <span className="text-sm font-bold text-slate-900">
                হ্যাঁ, আমার স্ট্রিক ও রিভিশনের জন্য দৈনিক রিমাইন্ডার চালু করুন
              </span>
            </label>

            {reminderEnabled && (
              <div className="mt-4 space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <div>
                  <div className="mb-2 text-xs font-bold text-slate-600">পছন্দের সময় (বাংলাদেশ সময়):</div>
                  <div className="grid grid-cols-2 gap-2">
                    {REMINDER_TIMES.map((t) => (
                      <button
                        key={t.value}
                        type="button"
                        onClick={() => setTimeDhaka(t.value)}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer ${
                          timeDhaka === t.value
                            ? 'border-[#0F766E] bg-[#0F766E] text-white'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-xs font-bold text-slate-600">রিমাইন্ডার মাধ্যম:</div>
                  <div className="flex flex-wrap gap-3">
                    {[
                      { key: 'email', label: 'ইমেইল' },
                      { key: 'inApp', label: 'ইন-অ্যাপ নোটিফিকেশন' },
                      { key: 'telegram', label: 'টেলিগ্রাম' },
                    ].map((ch) => (
                      <label key={ch.key} className="flex items-center gap-2 text-sm text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={(channels as any)[ch.key]}
                          onChange={(e) =>
                            setChannels((prev) => ({ ...prev, [ch.key]: e.target.checked }))
                          }
                          className="h-4 w-4 accent-[#0F766E]"
                        />
                        {ch.label}
                      </label>
                    ))}
                  </div>

                  {channels.telegram && telegramBotUsername && telegramLinkToken && (
                    <div className="mt-3 rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs text-teal-900">
                      টেলিগ্রাম রিমাইন্ডার পেতে বটটি সংযুক্ত করুন:{' '}
                      <a
                        href={`https://t.me/${telegramBotUsername}?start=${telegramLinkToken}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-bold underline"
                      >
                        টেলিগ্রাম বট খুলুন ↗
                      </a>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <Button onClick={() => handleFinishReminders(false)} disabled={saving}>
                এখন নয়, ড্যাশবোর্ডে যান
              </Button>
              <Button
                type="primary"
                size="large"
                loading={saving}
                onClick={() => handleFinishReminders(reminderEnabled)}
                className="bg-[#0F766E]! font-bold!"
              >
                <CheckCircle2 className="mr-1 inline h-4 w-4" /> সেভ করে শুরু করুন
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

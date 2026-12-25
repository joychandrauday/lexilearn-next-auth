'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Circle,
  PlayCircle,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { toBnDigits } from '@/lib/bn-digits';
import { dhakaDateLabelFromStr } from '@/lib/date-dhaka';
import { trackGa4Event } from '@/lib/analytics/ga4';

interface PlanTask {
  id: string;
  type: 'weak_topic' | 'mistake_review' | 'daily_practice';
  titleBn: string;
  subtitleBn: string;
  topicKey?: string;
  subjectKey?: string;
  categorySlug?: string;
  noteHref?: string;
  practiceHref?: string;
  mistakeCount?: number;
  completed: boolean;
}

interface WeakTopicSnapshot {
  topicKey: string;
  labelBn: string;
  accuracy: number;
  wrong: number;
  total: number;
  mistakeCount: number;
  noteHref: string;
  practiceHref: string;
}

interface PlanResponse {
  date: string;
  tomorrowDate: string;
  tasks: PlanTask[];
  tomorrowTasks: PlanTask[];
  weakTopics: WeakTopicSnapshot[];
  dueMistakeCount: number;
  minSample: number;
}

export default function PersonalPlanCard() {
  const { status } = useSession();
  const [plan, setPlan] = useState<PlanResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [guest, setGuest] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const trackedRef = useRef(false);

  useEffect(() => {
    if (status === 'loading') return;
    let alive = true;
    setLoading(true);
    fetch('/api/me/plan', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!alive || !json?.success) return;
        if (json.guest) {
          setGuest(true);
          setPlan(null);
        } else {
          setGuest(false);
          setPlan(json.plan || null);
          if (!trackedRef.current && json.plan) {
            trackedRef.current = true;
            trackGa4Event('plan_view', {
              source: 'dashboard_plan',
              tasks: json.plan.tasks?.length || 0,
              weak_topics: json.plan.weakTopics?.length || 0,
            });
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [status]);

  const toggleTask = async (task: PlanTask) => {
    if (!plan || togglingId) return;
    const nextCompleted = !task.completed;
    setTogglingId(task.id);
    // Optimistic update
    setPlan((prev) =>
      prev
        ? {
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === task.id ? { ...t, completed: nextCompleted } : t
            ),
          }
        : prev
    );

    try {
      const res = await fetch('/api/me/plan', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId: task.id,
          completed: nextCompleted,
          date: plan.date,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data?.error || 'Failed');
      }
      setPlan((prev) =>
        prev
          ? {
              ...prev,
              tasks: data.tasks || prev.tasks,
              tomorrowTasks: data.tomorrowTasks || prev.tomorrowTasks,
            }
          : prev
      );
      if (nextCompleted) {
        trackGa4Event('plan_task_complete', {
          task_id: task.id,
          task_type: task.type,
        });
        toast.success('দারুণ! আজকের একটি কাজ সম্পন্ন হয়েছে ✓');
      }
    } catch {
      // Revert optimistic update
      setPlan((prev) =>
        prev
          ? {
              ...prev,
              tasks: prev.tasks.map((t) =>
                t.id === task.id ? { ...t, completed: !nextCompleted } : t
              ),
            }
          : prev
      );
      toast.error('চেকলিস্ট সেভ করা যায়নি');
    } finally {
      setTogglingId(null);
    }
  };

  if (loading) {
    return (
      <section className="rounded-3xl border border-line bg-white p-6 min-h-[220px] animate-pulse space-y-3">
        <div className="h-5 w-44 bg-slate-200 rounded-full" />
        <div className="h-14 w-full bg-slate-100 rounded-2xl" />
        <div className="h-14 w-full bg-slate-100 rounded-2xl" />
      </section>
    );
  }

  if (guest) {
    return (
      <section className="rounded-3xl border border-line bg-white p-6 shadow-xs space-y-3">
        <h2 className="text-lg font-black text-ink m-0">আজকের পরিকল্পনা</h2>
        <p className="text-xs sm:text-sm text-muted m-0 leading-relaxed">
          আপনার ভুল উত্তর অনুযায়ী প্রতিদিন সর্বোচ্চ ৩টি ব্যক্তিগত করণীয় এবং আগামীকালের পরিকল্পনা তৈরি ও সেভ রাখতে লগইন করুন।
        </p>
        <Link
          href="/login"
          className="inline-flex items-center rounded-xl bg-primary px-4 py-2 text-xs font-black text-white no-underline hover:bg-primary-dark"
        >
          লগইন করে পরিকল্পনা চালু করুন →
        </Link>
      </section>
    );
  }

  if (!plan) return null;

  const completedCount = plan.tasks.filter((t) => t.completed).length;
  const allDoneToday = plan.tasks.length > 0 && completedCount === plan.tasks.length;

  return (
    <section
      aria-label="আজকের পরিকল্পনা"
      className="rounded-3xl border border-line bg-white p-5 sm:p-7 shadow-xs space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-primary bg-primary-tint border border-teal-200 px-2.5 py-0.5 rounded-full">
            <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
            {dhakaDateLabelFromStr(plan.date, { day: 'numeric', month: 'long' })}
          </span>
          <h2 className="text-xl font-black text-ink m-0 mt-1.5">আজকের পরিকল্পনা</h2>
          <p className="text-xs text-muted m-0 mt-0.5">
            আপনার ভুল ও অনুশীলনের ভিত্তিতে সর্বোচ্চ {toBnDigits(3)}টি দৈনিক করণীয়
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-cream px-4 py-2 text-center">
          <span className="text-lg font-black text-primary">
            {toBnDigits(completedCount)} / {toBnDigits(plan.tasks.length)}
          </span>
          <span className="block text-[10px] font-bold text-muted">সম্পন্ন</span>
        </div>
      </div>

      {/* Today's 3 tasks max */}
      <ul className="list-none p-0 m-0 space-y-3">
        {plan.tasks.map((task) => (
          <li
            key={task.id}
            className={`rounded-2xl border p-4 transition ${
              task.completed
                ? 'border-emerald-200 bg-emerald-50/50'
                : 'border-line bg-cream/60'
            }`}
          >
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => void toggleTask(task)}
                disabled={togglingId === task.id}
                aria-label={task.completed ? 'অসম্পন্ন হিসেবে চিহ্নিত করুন' : 'সম্পন্ন হিসেবে চিহ্নিত করুন'}
                className="mt-0.5 bg-transparent border-none p-0 cursor-pointer shrink-0 text-primary"
              >
                {task.completed ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-700" aria-hidden="true" />
                ) : (
                  <Circle className="w-5 h-5 text-slate-400 hover:text-primary" aria-hidden="true" />
                )}
              </button>

              <div className="flex-1 min-w-0 space-y-2">
                <div>
                  <h3
                    className={`text-sm font-black m-0 ${
                      task.completed ? 'line-through text-muted' : 'text-ink'
                    }`}
                  >
                    {task.titleBn}
                  </h3>
                  {task.subtitleBn && (
                    <p className="text-xs text-muted m-0 mt-0.5">{task.subtitleBn}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {task.noteHref && (
                    <Link
                      href={task.noteHref}
                      className="inline-flex items-center gap-1 rounded-xl border border-line bg-white px-3 py-1.5 font-bold text-ink no-underline hover:border-primary"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                      নোট পড়ুন
                    </Link>
                  )}
                  {task.practiceHref && (
                    <Link
                      href={task.practiceHref}
                      className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-1.5 font-black text-white no-underline hover:bg-primary-dark"
                    >
                      <PlayCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      {task.type === 'weak_topic' ? '১০ প্রশ্নের প্র্যাকটিস' : 'শুরু করুন'}
                    </Link>
                  )}
                  {typeof task.mistakeCount === 'number' && task.mistakeCount > 0 && (
                    <Link
                      href="/mistakes/review"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 no-underline hover:underline"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      ভুল রিভিশন: {toBnDigits(task.mistakeCount)}টি
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {/* Weak-topic cards note when < minSample */}
      {plan.weakTopics.length === 0 && (
        <p className="text-xs text-muted bg-cream border border-line rounded-xl px-3.5 py-2.5 m-0">
          একই টপিকে অন্তত {toBnDigits(plan.minSample)}টি প্রশ্ন সমাধান করলে স্বয়ংক্রিয়ভাবে দুর্বল টপিকের নোট ও প্র্যাকটিস প্ল্যান যুক্ত হবে।
        </p>
      )}

      {/* Tomorrow's generated plan */}
      {plan.tomorrowTasks.length > 0 && (
        <div
          className={`rounded-2xl border p-4 space-y-2.5 ${
            allDoneToday
              ? 'border-teal-300 bg-primary-tint'
              : 'border-line bg-cream/40'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-black text-ink m-0 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-primary" aria-hidden="true" />
              আগামীকালের পরিকল্পনা ({dhakaDateLabelFromStr(plan.tomorrowDate, { day: 'numeric', month: 'long' })})
            </h3>
            {allDoneToday && (
              <span className="text-[11px] font-black text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                আজকের সব সম্পন্ন!
              </span>
            )}
          </div>
          <ul className="list-none p-0 m-0 space-y-1.5 text-xs text-ink">
            {plan.tomorrowTasks.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-2">
                <span className="font-semibold">• {t.titleBn}</span>
                {t.practiceHref && (
                  <Link href={t.practiceHref} className="text-[11px] font-bold text-primary no-underline hover:underline shrink-0">
                    দেখুন →
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

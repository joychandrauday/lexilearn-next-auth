'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { useSession } from 'next-auth/react';
import { toast } from 'sonner';
import { toBnDigits } from '../lib/bn-digits';
import { todayDhaka } from '../lib/date-dhaka';
import { MOCK_META, MOCK_QUESTIONS } from '../lib/mock-tests/bcs-prelim-practice-1';

/**
 * Homepage "প্রতিদিনের প্রস্তুতির টুলগুলো" — each card carries a live
 * mini-preview of the real tool (real data only, no invented numbers).
 * The whole card links to the tool; interactive bits inside stop propagation.
 */

const INK = 'text-[#1A2E2A]';

/** Click handler for in-card interactions: never navigate away. */
function stopNav(e: React.MouseEvent) {
  e.preventDefault();
  e.stopPropagation();
}

// ------------------------------------------------------------------ shared

function ToolCard({
  href,
  title,
  sub,
  children,
}: {
  href: string;
  title: string;
  sub: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group flex flex-col bg-white border border-[#E9E0CB] rounded-3xl p-5 hover:border-[#0F766E]/40 hover:shadow-[0_10px_30px_rgba(15,118,110,0.10)] transition-all duration-300"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className={`text-base font-black ${INK} m-0 leading-snug`}>{title}</h3>
          <p className="text-[11px] text-[#6B7A73] m-0 mt-0.5">{sub}</p>
        </div>
        <span
          aria-hidden
          className="text-[#0F766E] font-black transition-transform duration-300 group-hover:translate-x-1 shrink-0"
        >
          →
        </span>
      </div>
      <div className="mt-4 flex-1">{children}</div>
    </Link>
  );
}

function PreviewLoading({ label }: { label: string }) {
  return <p className="text-xs text-[#8A978F] m-0 py-3">{label}</p>;
}

// ------------------------------------------------------------------ capsule

function CapsulePreview() {
  const [word, setWord] = useState<any>(null);
  const [failed, setFailed] = useState(false);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    axios
      .get('/api/daily-capsule')
      .then((res) => {
        const first = res.data?.capsule?.editorialWords?.[0];
        if (first?.word) setWord(first);
        else setFailed(true);
      })
      .catch(() => setFailed(true));
  }, []);

  if (failed) {
    return <PreviewLoading label="আজকের শব্দ এখন আসছে না — ভেতরে গিয়ে দেখো।" />;
  }
  if (!word) return <PreviewLoading label="আজকের শব্দ লোড হচ্ছে…" />;

  return (
    <div>
      <div
        className="h-[104px] [perspective:700px]"
        onMouseEnter={() => setFlipped(true)}
        onMouseLeave={() => setFlipped(false)}
      >
        <div
          className="relative w-full h-full transition-transform duration-500 [transform-style:preserve-3d]"
          style={{ transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
        >
          {/* front: the word */}
          <div className="absolute inset-0 bg-[#FBF6EE] border border-[#E9E0CB] rounded-2xl flex flex-col items-center justify-center px-3 [backface-visibility:hidden]">
            <span className={`text-xl font-black ${INK} capitalize leading-tight text-center line-clamp-2`}>
              {word.word}
            </span>
            <span className="text-[10px] text-[#8A978F] mt-1">শব্দটা আজকের ক্যাপসুলের</span>
          </div>
          {/* back: meaning */}
          <div
            className="absolute inset-0 bg-[#0F766E] rounded-2xl flex flex-col items-center justify-center px-3 [backface-visibility:hidden]"
            style={{ transform: 'rotateY(180deg)' }}
          >
            <span className="text-white text-sm font-bold text-center leading-snug line-clamp-3">
              {word.bangla || word.meaning}
            </span>
          </div>
        </div>
      </div>
      <span
        role="button"
        tabIndex={0}
        onClick={(e) => {
          stopNav(e);
          setFlipped((f) => !f);
        }}
        className="inline-block mt-2.5 text-[11px] font-bold text-[#0F766E] cursor-pointer select-none"
      >
        {flipped ? 'শব্দটা দেখো' : 'অর্থ দেখো'}
      </span>
    </div>
  );
}

// ------------------------------------------------------------------ pomodoro

const POMODORO_TOTAL = 25 * 60;

function PomodoroPreview() {
  const [left, setLeft] = useState(POMODORO_TOTAL);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setLeft((s) => (s > 0 ? s - 1 : s)), 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (left === 0 && running) {
      setRunning(false);
      setDone(true);
    }
  }, [left, running]);

  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');
  const progress = 1 - left / POMODORO_TOTAL;
  const R = 36;
  const C = 2 * Math.PI * R;

  const toggle = (e: React.MouseEvent) => {
    stopNav(e);
    if (done) {
      setDone(false);
      setLeft(POMODORO_TOTAL);
      setRunning(false);
      return;
    }
    setRunning((r) => !r);
  };

  return (
    <div className="flex items-center gap-4">
      <div className="relative w-[92px] h-[92px] shrink-0">
        <svg width="92" height="92" viewBox="0 0 92 92" className="-rotate-90">
          <circle cx="46" cy="46" r={R} fill="none" stroke="#E9E0CB" strokeWidth="7" />
          <circle
            cx="46"
            cy="46"
            r={R}
            fill="none"
            stroke="#0F766E"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - progress)}
            style={{ transition: 'stroke-dashoffset 0.9s linear' }}
          />
        </svg>
        <span className={`absolute inset-0 flex items-center justify-center text-base font-black tabular-nums ${INK}`}>
          {toBnDigits(`${mm}:${ss}`)}
        </span>
      </div>
      <div>
        <span
          role="button"
          tabIndex={0}
          onClick={toggle}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggle(e as unknown as React.MouseEvent);
            }
          }}
          className="inline-flex items-center gap-1.5 bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer select-none transition-colors"
        >
          {done ? 'আবার শুরু করো' : running ? 'থামাও' : 'শুরু করো'}
        </span>
        <p className="text-[11px] text-[#6B7A73] m-0 mt-2 leading-relaxed">
          {done ? '২৫ মিনিট শেষ — ভালো করেছ।' : '২৫ মিনিটের একটা সেশন এখানেই শুরু করো।'}
        </p>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ panic sheet

function PanicPreview() {
  const [words, setWords] = useState<any[] | null>(null);

  useEffect(() => {
    axios
      .get('/api/words', { params: { limit: 50 } })
      .then((res) => setWords(Array.isArray(res.data?.data) ? res.data.data : []))
      .catch(() => setWords([]));
  }, []);

  if (words === null) return <PreviewLoading label="শব্দ তালিকা লোড হচ্ছে…" />;
  if (!words.length) return <PreviewLoading label="শব্দ তালিকা এখন পাওয়া যাচ্ছে না।" />;

  const visible = words.slice(0, 3);
  const blurred = words.slice(3, 6);

  return (
    <div>
      <ul className="list-none p-0 m-0 space-y-1.5">
        {visible.map((w, i) => (
          <li
            key={w._id || i}
            className="flex items-center justify-between gap-2 bg-[#FBF6EE] border border-[#E9E0CB] rounded-xl px-3 py-1.5"
          >
            <span className={`text-[13px] font-black ${INK} capitalize shrink-0 max-w-[48%] truncate`}>{w.word}</span>
            <span className="text-[11px] text-[#0F766E] font-bold truncate text-right">{w.bangla || w.meaning}</span>
          </li>
        ))}
        {blurred.map((w, i) => (
          <li
            key={`b-${w._id || i}`}
            aria-hidden
            className="flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 select-none"
          >
            <span className="text-[13px] font-black text-[#1A2E2A] capitalize blur-[3px]">{w.word}</span>
            <span className="text-[11px] blur-[3px]">{w.bangla || w.meaning}</span>
          </li>
        ))}
      </ul>
      <p className="text-[11px] text-[#8A978F] m-0 mt-2">
        শেষ মুহূর্তের মোট {toBnDigits(words.length)}টা শব্দ — বাকিগুলো ভেতরে।
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ planner

function PlannerPreview() {
  const { data: session } = useSession();
  const [email, setEmail] = useState('');
  const [tasks, setTasks] = useState<any[] | null>(null);
  const busyRef = useRef<string | null>(null);

  // Same identity resolution as the planner page itself.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let em = session?.user?.email || '';
    if (!em) {
      em = localStorage.getItem('owl_user_email') || localStorage.getItem('lexi_user_email') || '';
    }
    if (!em) {
      let guestId = localStorage.getItem('owl_guest_id') || localStorage.getItem('lexi_guest_id');
      if (!guestId) {
        guestId = 'guest_' + Math.random().toString(36).substring(2, 9);
        localStorage.setItem('owl_guest_id', guestId);
        localStorage.setItem('lexi_guest_id', guestId);
      }
      em = `${guestId}@guest.growwithowl.com`;
    }
    setEmail(em);
  }, [session]);

  useEffect(() => {
    if (!email) return;
    axios
      .get('/api/study-planner', { params: { userEmail: email } })
      .then((res) => {
        if (res.data?.success) setTasks(res.data.routine?.tasks || []);
        else setTasks([]);
      })
      .catch(() => setTasks([]));
  }, [email]);

  const toggle = async (e: React.MouseEvent, task: any) => {
    stopNav(e);
    if (!email || busyRef.current) return;
    busyRef.current = task.id;
    const prev = tasks;
    const optimistic = (tasks || []).map((t) =>
      t.id === task.id ? { ...t, isCompleted: !t.isCompleted } : t
    );
    setTasks(optimistic);
    try {
      const res = await axios.post('/api/study-planner', {
        action: 'toggle-task',
        userEmail: email,
        taskId: task.id,
      });
      if (res.data?.success && res.data.routine) {
        setTasks(res.data.routine.tasks || []);
      } else {
        setTasks(prev);
      }
    } catch {
      setTasks(prev);
      toast.error('টিক সেভ হয়নি — আবার চেষ্টা করো');
    } finally {
      busyRef.current = null;
    }
  };

  if (tasks === null) return <PreviewLoading label="আজকের রুটিন লোড হচ্ছে…" />;
  if (!tasks.length) return <PreviewLoading label="আজকের রুটিন এখনো তৈরি হয়নি।" />;

  const shown = tasks.slice(0, 3);
  const doneCount = tasks.filter((t) => t.isCompleted).length;

  return (
    <div>
      <ul className="list-none p-0 m-0 space-y-1.5">
        {shown.map((t) => (
          <li key={t.id} className="flex items-start gap-2.5">
            <span
              role="button"
              tabIndex={0}
              aria-label={t.isCompleted ? 'টাস্ক বাতিল করো' : 'টাস্ক সম্পন্ন করো'}
              onClick={(e) => toggle(e, t)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggle(e as unknown as React.MouseEvent, t);
                }
              }}
              className={`mt-0.5 w-[18px] h-[18px] rounded-md border flex items-center justify-center shrink-0 cursor-pointer select-none text-[11px] font-black transition-colors ${
                t.isCompleted
                  ? 'bg-[#0F766E] border-[#0F766E] text-white'
                  : 'border-[#C5A880] text-transparent hover:border-[#0F766E]'
              }`}
            >
              ✓
            </span>
            <span
              className={`text-[12px] leading-snug line-clamp-2 ${
                t.isCompleted ? 'text-[#8A978F] line-through' : `${INK} font-bold`
              }`}
            >
              {t.title}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-[11px] text-[#8A978F] m-0 mt-2">
        আজকের {toBnDigits(doneCount)}/{toBnDigits(tasks.length)}টা সম্পন্ন
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ mock

const MOCK_Q = MOCK_QUESTIONS[0];
const MOCK_KEYS = ['a', 'b', 'c', 'd'] as const;
const MOCK_LABELS: Record<string, string> = { a: 'ক', b: 'খ', c: 'গ', d: 'ঘ' };

function MockPreview() {
  const [picked, setPicked] = useState<string | null>(null);
  if (!MOCK_Q) return <PreviewLoading label="প্রশ্ন লোড হচ্ছে…" />;

  const answered = picked !== null;

  return (
    <div>
      <p className={`text-[12px] font-bold ${INK} leading-relaxed m-0 line-clamp-3`}>
        {MOCK_Q.question}
      </p>
      <div className="grid grid-cols-2 gap-1.5 mt-3">
        {MOCK_KEYS.map((k) => {
          const isCorrect = k === MOCK_Q.answer;
          const isPicked = k === picked;
          let cls = 'border-[#E9E0CB] bg-[#FBF6EE] text-[#43554F] hover:border-[#0F766E]/50';
          if (answered && isCorrect) cls = 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] font-bold';
          else if (answered && isPicked && !isCorrect)
            cls = 'border-red-400 bg-red-50 text-red-700 font-bold';
          else if (answered) cls = 'border-[#E9E0CB] text-[#8A978F] opacity-60';
          return (
            <span
              key={k}
              role="button"
              tabIndex={0}
              onClick={(e) => {
                stopNav(e);
                if (!answered) setPicked(k);
              }}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !answered) {
                  e.preventDefault();
                  setPicked(k);
                }
              }}
              className={`text-[11px] leading-snug border rounded-lg px-2 py-1.5 cursor-pointer select-none transition-colors ${cls} ${answered ? 'cursor-default' : ''}`}
            >
              <b>{MOCK_LABELS[k]}.</b> {MOCK_Q.options[k]}
            </span>
          );
        })}
      </div>
      <p className="text-[11px] m-0 mt-2 h-4">
        {answered ? (
          picked === MOCK_Q.answer ? (
            <span className="font-bold text-[#0F766E]">ঠিক হয়েছে। বাকি প্রশ্ন ভেতরে।</span>
          ) : (
            <span className="font-bold text-red-600">
              ভুল — সঠিক উত্তর {MOCK_LABELS[MOCK_Q.answer]}। ভেতরে আরও প্রশ্ন আছে।
            </span>
          )
        ) : (
          <span className="text-[#8A978F]">উত্তর দিতে অপশনে চাপ দাও।</span>
        )}
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ campaign

// Stage names mirror app/campaign/page.tsx CAMPAIGN_STAGES (ids 1-5).
const CAMPAIGN_LEVELS = [
  'উপজেলা গণগ্রন্থাগার',
  'জেলা প্রশাসকের কার্যালয়',
  'বিভাগীয় কমিশনার কমপ্লেক্স',
  'পিএসসি ভবন, আগারগাঁও',
  'বাংলাদেশ সচিবালয়',
];

function CampaignPreview() {
  const [starsMap, setStarsMap] = useState<Record<number, number>>({ 1: 0 });

  useEffect(() => {
    try {
      const saved = localStorage.getItem('lexilearn_bcs_campaign');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') setStarsMap(parsed);
      }
    } catch {
      // keep default
    }
  }, []);

  const totalStars = Object.values(starsMap).reduce((a, c) => a + (Number(c) || 0), 0);
  const firstUnstarted = CAMPAIGN_LEVELS.findIndex((_, i) => !(starsMap[i + 1] > 0));
  const currentIdx = firstUnstarted === -1 ? CAMPAIGN_LEVELS.length - 1 : firstUnstarted;
  const allDone = firstUnstarted === -1;

  return (
    <div>
      <div className="flex items-center pt-2 px-1" aria-hidden>
        {CAMPAIGN_LEVELS.map((name, i) => {
          const done = (starsMap[i + 1] || 0) > 0;
          const isCurrent = i === currentIdx && !allDone;
          return (
            <React.Fragment key={name}>
              {i > 0 ? (
                <span className={`flex-1 h-[3px] rounded ${done || isCurrent ? 'bg-[#0F766E]' : 'bg-[#E9E0CB]'}`} />
              ) : null}
              <span
                className={`w-6 h-6 rounded-full border-2 flex items-center justify-center text-[10px] font-black shrink-0 transition-colors ${
                  done
                    ? 'bg-[#0F766E] border-[#0F766E] text-white'
                    : isCurrent
                      ? 'border-[#C5A880] bg-white text-[#8A6D3B]'
                      : 'border-[#E9E0CB] bg-white text-[#A8B5AC]'
                }`}
              >
                {toBnDigits(i + 1)}
              </span>
            </React.Fragment>
          );
        })}
      </div>
      <p className="text-[11px] text-[#6B7A73] m-0 mt-3 leading-relaxed">
        {allDone ? (
          <>
            সব ধাপ শেষ — মোট স্টার <b className="text-[#0F766E]">{toBnDigits(totalStars)}</b>।
          </>
        ) : (
          <>
            এখন তুমি আছ <b className={`${INK}`}>{CAMPAIGN_LEVELS[currentIdx]}</b> ধাপে
            {totalStars > 0 ? (
              <>
                {' '}· মোট স্টার <b className="text-[#0F766E]">{toBnDigits(totalStars)}</b>
              </>
            ) : (
              ' — প্রথম ধাপ থেকে শুরু করো।'
            )}
          </>
        )}
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ focus writing

function FocusPreview() {
  const [topics, setTopics] = useState<any[] | null>(null);

  useEffect(() => {
    axios
      .get('/api/focus-writing/titles')
      .then((res) => setTopics(res.data?.success ? res.data.topics || [] : []))
      .catch(() => setTopics([]));
  }, []);

  const todayTopic = useMemo(() => {
    if (!topics?.length) return null;
    const [y, m, d] = todayDhaka().split('-').map(Number);
    const ordinal = Math.floor(Date.UTC(y, (m || 1) - 1, d || 1) / 86400000);
    return topics[ordinal % topics.length];
  }, [topics]);

  if (topics === null) return <PreviewLoading label="আজকের টপিক লোড হচ্ছে…" />;
  if (!topics.length || !todayTopic)
    return <PreviewLoading label="আজকের টপিক এখন পাওয়া যাচ্ছে না।" />;

  return (
    <div>
      <p className="text-[10px] font-black uppercase tracking-wider text-[#0F766E] m-0">
        আজকের টপিক · {toBnDigits(todayTopic.topicNumber)}
      </p>
      <p className={`text-[15px] font-black ${INK} leading-snug m-0 mt-1.5 line-clamp-3`}>
        {todayTopic.titleBn || todayTopic.title}
      </p>
      <p className="text-[11px] text-[#8A978F] m-0 mt-2">
        {toBnDigits(topics.length)}টি টপিক থেকে প্রতিদিন একটা বদলায়।
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ section

export default function HomeTools() {
  return (
    <section className="py-10 md:py-14 bg-[#FBF6EE] border-b border-[#E9E0CB]">
      <div className="max-w-7xl mx-auto px-4">
        <h2 className={`text-2xl sm:text-3xl font-black ${INK} m-0 mb-6 tracking-tight`}>
          প্রতিদিনের প্রস্তুতির টুলগুলো
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          <ToolCard href="/daily-capsule" title="ডেইলি ক্যাপসুল" sub="৫টি শব্দ ও ৫টি কুইজ, প্রতিদিন">
            <CapsulePreview />
          </ToolCard>

          <ToolCard href="/pomodoro" title="পোমোডোরো" sub="ফোকাস টাইমার · এক সেশনে ২৫ মিনিট">
            <PomodoroPreview />
          </ToolCard>

          <ToolCard href="/panic-sheet" title="প্যানিক শিট" sub="শেষ মুহূর্তের শব্দ তালিকা">
            <PanicPreview />
          </ToolCard>

          <ToolCard href="/planner" title="প্ল্যানার" sub="আজকের রুটিন ও টাস্ক">
            <PlannerPreview />
          </ToolCard>

          <ToolCard
            href="/mock-test"
            title="প্র্যাকটিস মক"
            sub={`${toBnDigits(MOCK_META.totalQuestions)} প্রশ্ন · ${toBnDigits(MOCK_META.durationMinutes)} মিনিট`}
          >
            <MockPreview />
          </ToolCard>

          <ToolCard href="/campaign" title="BCS সারভাইভার" sub="৫টি ধাপের পথ">
            <CampaignPreview />
          </ToolCard>

          <ToolCard href="/focus-writing" title="ফোকাস রাইটিং" sub="ব্যাংক রিটেনের অনুশীলন">
            <FocusPreview />
          </ToolCard>
        </div>
      </div>
    </section>
  );
}

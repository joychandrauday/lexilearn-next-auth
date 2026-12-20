'use client';

import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  BookOpen,
  Bug,
  CheckCircle2,
  Lightbulb,
  Mail,
  MessageCircle,
  MessageSquareText,
  Send,
} from 'lucide-react';

const TYPES = [
  { value: 'feature', label: 'ফিচার', icon: Lightbulb },
  { value: 'resource', label: 'রিসোর্স', icon: BookOpen },
  { value: 'bug', label: 'বাগ', icon: Bug },
  { value: 'other', label: 'অন্যান্য', icon: MessageCircle },
];

const EXAMS = ['বিসিএস', 'বাংলাদেশ ব্যাংক AD', 'কম্বাইন্ড ব্যাংক', 'প্রাইমারি শিক্ষক', 'এনটিআরসিএ', 'অন্যান্য'];

const DRAFT_KEY = 'owl_feedback_draft';
const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Landing-page feedback request form. Guests keep their draft across login. */
export default function FeedbackRequestForm() {
  const { status, data: session } = useSession();
  const [type, setType] = useState('feature');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [exam, setExam] = useState('');
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [duplicate, setDuplicate] = useState<{ title: string; status: string } | null>(null);

  useEffect(() => {
    if (session?.user?.email) setEmail(session.user.email);
  }, [session?.user?.email]);

  const emailOk = status === 'authenticated' || EMAIL_OK.test(email.trim());
  const valid = title.trim().length >= 3 && description.trim().length >= 10 && emailOk;

  const submit = async () => {
    if (title.trim().length < 3 || description.trim().length < 10) {
      toast.error('শিরোনাম দিন এবং অন্তত ১০ অক্ষরের বিবরণ লিখুন');
      return;
    }
    if (!emailOk) {
      toast.error('সঠিক ইমেইল ঠিকানা দিন');
      return;
    }
    if (status !== 'authenticated') {
      try {
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ type, title, description, exam }));
      } catch {}
      window.location.href = `/login?callbackUrl=/feedback&email=${encodeURIComponent(email.trim())}`;
      return;
    }
    setSubmitting(true);
    setDuplicate(null);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, title, description, exam, name: session?.user?.name || '' }),
      });
      const json = await res.json().catch(() => null);
      if (res.status === 409 && json?.duplicate) {
        setDuplicate({ title: json.candidate?.title || title, status: json.candidate?.status || 'new' });
        return;
      }
      if (!res.ok) throw new Error(json?.error || 'পাঠানো যায়নি');
      setDone(true);
      setTitle('');
      setDescription('');
      setExam('');
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <div className="rounded-3xl border border-[#C5A880]/60 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#0B5A54]/10 text-[#0B5A54]">
          <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
        </div>
        <h3 className="mt-3 text-lg font-black text-[#1A2E2A]">অনুরোধ জমা হয়েছে</h3>
        <p className="mt-1 text-sm leading-relaxed text-[#1A2E2A]/70">
          ধন্যবাদ! অ্যাডমিন প্যানেলে এটি পৌঁছেছে। স্ট্যাটাস ও উত্তর এখানে দেখতে পাবেন।
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Link href="/feedback" className="rounded-xl bg-[#0B5A54] px-4 py-2 text-xs font-bold text-[#FFF9EE] no-underline hover:bg-[#0F766E]">
            আমার অনুরোধ দেখুন
          </Link>
          <button type="button" onClick={() => setDone(false)} className="rounded-xl border border-[#C5A880]/70 bg-white px-4 py-2 text-xs font-bold text-[#1A2E2A]">
            আরেকটি পাঠান
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-3xl border border-[#C5A880]/60 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0B5A54] text-[#FFF9EE]">
          <MessageSquareText className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h3 className="m-0 text-base font-black text-[#1A2E2A]">আপনার অনুরোধ লিখুন</h3>
          <p className="m-0 mt-0.5 text-[11px] leading-relaxed text-[#1A2E2A]/60">
            ২ মিনিটে লিখে ফেলুন — অ্যাডমিন প্যানেলে সরাসরি যাবে।
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {TYPES.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.value}
              type="button"
              onClick={() => setType(t.value)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                type === t.value
                  ? 'border-[#0B5A54] bg-[#0B5A54] text-[#FFF9EE]'
                  : 'border-[#C5A880]/50 bg-[#FFF9EE] text-[#1A2E2A]/80 hover:border-[#0B5A54]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {t.label}
            </button>
          );
        })}
      </div>

      <label htmlFor="landing-fb-email" className="mt-4 block text-[11px] font-black text-[#1A2E2A]/70">
        আপনার ইমেইল
      </label>
      <div className="relative mt-1">
        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B5A54]/70" aria-hidden="true" />
        <input
          id="landing-fb-email"
          type="email"
          value={email}
          readOnly={status === 'authenticated'}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@example.com"
          autoComplete="email"
          className={`w-full rounded-xl border border-[#C5A880]/50 pl-9 pr-3 py-2 text-sm text-[#1A2E2A] focus:border-[#0B5A54] focus:outline-none ${
            status === 'authenticated' ? 'bg-[#F5F1E8]' : 'bg-[#FFFDF8]'
          }`}
        />
      </div>
      <p className="m-0 mt-1 text-[10px] leading-relaxed text-[#1A2E2A]/50">
        {status === 'authenticated'
          ? 'আপনার লগইন করা অ্যাকাউন্টের ইমেইল ব্যবহার হচ্ছে।'
          : 'এই ইমেইল দিয়ে লগইন করলে আপনার লেখা অনুরোধটি আপনার অ্যাকাউন্টে যুক্ত হবে।'}
      </p>

      <label htmlFor="landing-fb-title" className="mt-3 block text-[11px] font-black text-[#1A2E2A]/70">
        শিরোনাম
      </label>
      <input
        id="landing-fb-title"
        value={title}
        maxLength={160}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="সংক্ষেপে কী দরকার"
        className="mt-1 w-full rounded-xl border border-[#C5A880]/50 bg-[#FFFDF8] px-3 py-2 text-sm text-[#1A2E2A] focus:border-[#0B5A54] focus:outline-none"
      />

      <label htmlFor="landing-fb-desc" className="mt-3 block text-[11px] font-black text-[#1A2E2A]/70">
        বিস্তারিত
      </label>
      <textarea
        id="landing-fb-desc"
        rows={4}
        value={description}
        maxLength={4000}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="কী সমস্যা, কোথায়, বা কী যোগ হলে ভালো হয়…"
        className="mt-1 w-full rounded-xl border border-[#C5A880]/50 bg-[#FFFDF8] px-3 py-2 text-sm text-[#1A2E2A] focus:border-[#0B5A54] focus:outline-none"
      />

      <label htmlFor="landing-fb-exam" className="mt-3 block text-[11px] font-black text-[#1A2E2A]/70">
        পরীক্ষা (ঐচ্ছিক)
      </label>
      <select
        id="landing-fb-exam"
        value={exam}
        onChange={(e) => setExam(e.target.value)}
        className="mt-1 w-full rounded-xl border border-[#C5A880]/50 bg-[#FFFDF8] px-3 py-2 text-sm text-[#1A2E2A] focus:border-[#0B5A54] focus:outline-none"
      >
        <option value="">বাছাই করুন</option>
        {EXAMS.map((e) => (
          <option key={e} value={e}>{e}</option>
        ))}
      </select>

      {duplicate && (
        <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-[11px] text-amber-900">
          <p className="m-0 font-bold">একই ধরনের অনুরোধ আগেই আছে: “{duplicate.title}”</p>
          <Link href="/feedback" className="mt-1 inline-block font-bold underline">পুরোনো অনুরোধটি দেখুন</Link>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 text-[10px] leading-relaxed text-[#1A2E2A]/50">
          {status === 'authenticated'
            ? 'জমা দিলে স্ট্যাটাস /feedback-এ দেখা যাবে।'
            : 'পাঠানোর সময় লগইন লাগবে — আপনার লেখা হারাবে না।'}
        </p>
        <button
          type="button"
          onClick={submit}
          disabled={submitting || !valid}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B5A54] px-5 py-2.5 text-xs font-black text-[#FFF9EE] transition hover:bg-[#0F766E] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          {submitting ? 'পাঠানো হচ্ছে…' : status === 'authenticated' ? 'অনুরোধ পাঠান' : 'লগইন করে পাঠান'}
        </button>
      </div>
    </div>
  );
}

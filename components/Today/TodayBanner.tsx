'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CloseOutlined, CalendarOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { todayDhaka } from '../../lib/date-dhaka';
import { toBnDigits } from '../../lib/bn-digits';

/**
 * First-visit-per-day Today banner (§3.2, bottom-sheet).
 * Never a modal, never blocks content or the header: anchored to the bottom
 * (above the mobile BottomNav), dismissed for the rest of the Dhaka day.
 */
export default function TodayBanner() {
  const pathname = usePathname();
  const [data, setData] = useState<any>(null);
  const [open, setOpen] = useState(false);

  const date = todayDhaka();
  const storageKey = `owlprep-today-banner-${date}`;

  useEffect(() => {
    if (!pathname || pathname.startsWith('/today')) return;
    // Never interrupt a timed test, a focus tool or an active duel.
    const suppressed = [
      '/pomodoro',
      '/bank-ad-60',
      '/daily-10',
      '/quiz',
      '/battle',
      '/cloze',
      '/campaign',
      '/flashcards',
      '/high-frequency-333',
      '/login',
    ];
    if (suppressed.some((prefix) => pathname.startsWith(prefix))) return;
    try {
      if (localStorage.getItem(storageKey)) return;
    } catch {
      return;
    }

    let shown = false;
    const show = () => {
      if (shown) return;
      shown = true;
      setOpen(true);
      window.removeEventListener('scroll', onScroll);
    };
    const onScroll = () => {
      if (window.scrollY > 120) show();
    };

    const timer = setTimeout(show, 1500);
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScroll);
      clearTimeout(timer);
    };
  }, [pathname, storageKey]);

  useEffect(() => {
    if (!open) return;
    fetch('/api/today/banner')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => json?.success && setData(json))
      .catch(() => {});
  }, [open]);

  const dismiss = () => {
    try {
      localStorage.setItem(storageKey, '1');
    } catch {
      /* ignore */
    }
    setOpen(false);
  };

  // Esc closes and counts as the daily dismiss.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open || !data) return null;

  const meta: string[] = [];
  if (data.questionCount > 0) meta.push(`${toBnDigits(data.questionCount)}টা প্রশ্ন`);
  if (data.eventCount > 0) meta.push(`${toBnDigits(data.eventCount)}টা ঘটনা`);

  return (
    <div
      role="dialog"
      aria-label="আজকের দিন"
      className="fixed z-40 inset-x-3 bottom-[150px] md:inset-x-auto md:right-4 md:bottom-24 md:w-96"
    >
      <div className="bg-white rounded-t-3xl md:rounded-3xl border border-emerald-200 shadow-2xl px-4 pt-2 pb-4 space-y-2">
        {/* sheet handle */}
        <div className="flex justify-center md:hidden">
          <span className="w-10 h-1 rounded-full bg-gray-300" />
        </div>

        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-emerald-800 font-black text-sm">
            <CalendarOutlined />
            আজকের দিন
          </div>
          <button
            onClick={dismiss}
            aria-label="আজ আর দেখাব না"
            className="h-9 px-2.5 rounded-full hover:bg-gray-100 text-gray-500 flex items-center gap-1 text-[11px] font-bold"
          >
            <CloseOutlined className="text-[10px]" />
            আজ আর দেখাব না
          </button>
        </div>

        <div>
          <p className="m-0 font-black text-gray-900 text-sm leading-snug">{data.headlineBn}</p>
          {data.eventSummaryBn ? (
            <p className="m-0 mt-1 text-[11px] text-gray-500 leading-relaxed line-clamp-2">
              {data.eventSummaryBn}
            </p>
          ) : null}
          {data.teaserStem ? (
            <p className="m-0 mt-2 text-[11px] text-gray-700 bg-gray-50 border border-gray-100 rounded-lg px-2.5 py-1.5">
              ❝ {data.teaserStem}…
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="text-[10px] text-gray-600 font-bold">
            {meta.join(' · ') || 'আজকের সেট তৈরি'}
          </span>
          <Link
            href={`/today/${data.date}`}
            onClick={dismiss}
            className="text-[11px] font-black text-white bg-emerald-700 hover:bg-emerald-600 rounded-full px-3 py-2 flex items-center gap-1 min-h-[36px]"
          >
            সব দেখো <ArrowRightOutlined className="text-[9px]" />
          </Link>
        </div>
      </div>
    </div>
  );
}

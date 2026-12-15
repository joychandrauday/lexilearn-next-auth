'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CloseOutlined, CalendarOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { todayDhaka } from '../../lib/date-dhaka';
import { toBnDigits } from '../../lib/bn-digits';

/**
 * First-visit-per-day Today banner (§3.2).
 * Never a modal, never blocks content: a dismissible card that appears after
 * 1.5s or the first scroll, whichever is later.
 */
export default function TodayBanner() {
  const pathname = usePathname();
  const [data, setData] = useState<any>(null);
  const [open, setOpen] = useState(false);

  const date = todayDhaka();
  const storageKey = `owlprep-today-banner-${date}`;

  useEffect(() => {
    if (!pathname || pathname.startsWith('/today')) return;
    if (pathname === '/pomodoro' || pathname.startsWith('/bank-ad-60')) return;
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

  if (!open || !data) return null;

  return (
    <div className="fixed z-40 left-3 right-3 bottom-20 md:left-auto md:right-4 md:top-24 md:bottom-auto md:w-96">
      <div className="bg-white rounded-2xl border border-emerald-200 shadow-2xl p-4 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-emerald-800 font-black text-sm">
            <CalendarOutlined />
            আজকের দিন
          </div>
          <button
            onClick={dismiss}
            aria-label="আজ আর দেখাব না"
            className="w-7 h-7 rounded-full hover:bg-gray-100 text-gray-400 flex items-center justify-center"
          >
            <CloseOutlined className="text-xs" />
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
          <span className="text-[10px] text-gray-400 font-bold">
            {toBnDigits(data.questionCount)}টা প্রশ্ন · {toBnDigits(data.eventCount)}টা ঘটনা
          </span>
          <Link
            href={`/today/${data.date}`}
            onClick={dismiss}
            className="text-[11px] font-black text-white bg-emerald-700 hover:bg-emerald-600 rounded-full px-3 py-1.5 flex items-center gap-1"
          >
            সব দেখো <ArrowRightOutlined className="text-[9px]" />
          </Link>
        </div>
      </div>
    </div>
  );
}

'use client';

import React from 'react';
import type { OwlPushNudge } from '../../lib/ai/push-nudges';

interface OwlPushBubbleProps {
  nudge: OwlPushNudge;
  hasBottomNav: boolean;
  onAccept: (nudge: OwlPushNudge) => void;
  onDismiss: () => void;
}

/**
 * Lightweight, dependency-free contextual push message card anchored above
 * the floating AI icon button. Sized carefully for 360px+ mobile screens.
 */
export default function OwlPushBubble({
  nudge,
  hasBottomNav,
  onAccept,
  onDismiss,
}: OwlPushBubbleProps) {
  const positionClass = hasBottomNav
    ? 'bottom-[calc(8.6rem+env(safe-area-inset-bottom))] md:bottom-[5.5rem]'
    : 'bottom-[calc(5.2rem+env(safe-area-inset-bottom))] md:bottom-[5.5rem]';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed right-3.5 md:right-6 ${positionClass} z-40 max-w-[min(288px,calc(100vw-28px))] sm:max-w-[310px] origin-bottom-right animate-[owlPushIn_260ms_cubic-bezier(0.22,1,0.36,1)]`}
    >
      <div className="relative rounded-2xl bg-white text-slate-900 border border-emerald-200/90 shadow-[0_12px_32px_rgba(15,46,42,0.16)] p-3 pr-9">
        {/* Close button with generous touch hit area */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDismiss();
          }}
          aria-label="বার্তা বন্ধ করুন"
          className="absolute top-1.5 right-1.5 w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer touch-manipulation"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>

        <div
          onClick={() => onAccept(nudge)}
          className="cursor-pointer space-y-1.5 touch-manipulation"
        >
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[10px] font-bold text-emerald-800 max-w-full">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
            <span className="truncate">{nudge.badge}</span>
          </div>

          <p className="m-0 text-xs font-semibold text-slate-800 leading-snug">
            {nudge.message}
          </p>

          <div className="pt-0.5 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-700 hover:text-emerald-800">
              <span>{nudge.ctaLabel}</span>
              <span aria-hidden="true">→</span>
            </span>
          </div>
        </div>

        {/* Speech bubble pointer aligned directly over the bottom-right icon button */}
        <span
          aria-hidden="true"
          className="absolute -bottom-1.5 right-5 w-3 h-3 rotate-45 bg-white border-r border-b border-emerald-200/90"
        />
      </div>
    </div>
  );
}

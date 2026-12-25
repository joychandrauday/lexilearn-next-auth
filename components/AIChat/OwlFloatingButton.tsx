'use client';

import React from 'react';
import OwlLauncherIcon from './OwlLauncherIcon';
import { siteConfig } from '../../lib/config/site';

interface OwlFloatingButtonProps {
  hasBottomNav: boolean;
  hasUnreadPush?: boolean;
  onClick: () => void;
}

/**
 * Icon-only floating launcher for Owl AI (no visible text label, custom owl SVG).
 * Mobile-aware bottom offset avoids BottomNav and BankAdNav cleanly.
 */
export default function OwlFloatingButton({
  hasBottomNav,
  hasUnreadPush = false,
  onClick,
}: OwlFloatingButtonProps) {
  const positionClass = hasBottomNav
    ? 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-3.5 md:bottom-6 md:right-6'
    : 'bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-3.5 md:bottom-6 md:right-6';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${siteConfig.bot.name} খুলুন`}
      title={siteConfig.bot.name}
      className={`fixed ${positionClass} z-40 w-[52px] h-[52px] md:w-14 md:h-14 rounded-2xl flex items-center justify-center bg-gradient-to-br from-[#0A2522] via-[#0C443E] to-[#0F766E] text-white border border-emerald-300/35 shadow-[0_10px_28px_rgba(10,37,34,0.42)] hover:shadow-[0_14px_34px_rgba(10,37,34,0.52)] hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer touch-manipulation group`}
    >
      <OwlLauncherIcon
        size={30}
        variant="fab"
        className="transition-transform duration-200 group-hover:scale-105"
      />
      {hasUnreadPush ? (
        <span className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5" aria-hidden="true">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-300 opacity-80" />
          <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-amber-400 border-2 border-[#083D39]" />
        </span>
      ) : (
        <span
          className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-300 border-2 border-[#0A2522]"
          aria-hidden="true"
        />
      )}
    </button>
  );
}

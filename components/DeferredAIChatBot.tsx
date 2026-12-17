'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { siteConfig } from '../lib/config/site';

// Code-split the heavy AI chatbot (antd + framer-motion + axios + markdown)
// completely out of the initial page bundle. Render only a lightweight
// launcher button until the user clicks it or an in-page "AI ব্যাখ্যা" action
// dispatches the open event — saving ~100+ KiB of unused JS on every route.
const AIChatBot = dynamic(() => import('./AIChatBot'), { ssr: false });

export default function DeferredAIChatBot() {
  const pathname = usePathname();
  const [loaded, setLoaded] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);

  useEffect(() => {
    if (loaded) return;
    const handleAskEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ prompt?: string }>).detail;
      if (detail?.prompt) {
        setPendingPrompt(detail.prompt);
      }
      setLoaded(true);
    };
    window.addEventListener(siteConfig.bot.eventTrigger, handleAskEvent);
    window.addEventListener(siteConfig.bot.legacyEventTrigger, handleAskEvent);
    return () => {
      window.removeEventListener(siteConfig.bot.eventTrigger, handleAskEvent);
      window.removeEventListener(siteConfig.bot.legacyEventTrigger, handleAskEvent);
    };
  }, [loaded]);

  if (pathname === '/pomodoro') {
    return null;
  }

  if (loaded) {
    return <AIChatBot initialOpen initialPrompt={pendingPrompt} />;
  }

  return (
    <button
      type="button"
      onClick={() => setLoaded(true)}
      className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 flex items-center gap-2 bg-emerald-700 text-white p-2.5 md:px-3.5 md:py-2.5 rounded-full shadow-md hover:shadow-lg hover:scale-105 active:scale-95 transition-all duration-300 font-bold border border-emerald-800 group cursor-pointer"
      aria-label={`Open ${siteConfig.bot.name}`}
    >
      <div className="relative w-6 h-6 flex items-center justify-center group-hover:rotate-12 transition-transform">
        <Image
          src="/iconflat.png"
          alt="Owl AI"
          width={24}
          height={24}
          className="object-contain w-full h-full drop-shadow-xs"
        />
        <span className="absolute -top-1 -right-1 flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-200 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-300 border border-emerald-800" />
        </span>
      </div>
      <span className="hidden md:inline text-xs font-black tracking-wide pr-1">
        {siteConfig.bot.name}
      </span>
    </button>
  );
}

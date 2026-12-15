'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';

// Non-critical global islands that previously hydrated synchronously on
// every page: Today's banner, first-touch funnel capture, PWA registration
// and the legacy-sync effect (moved out of Providers). None of them affect
// first paint or interaction readiness, so load them on idle — same
// pattern as DeferredAIChatBot / DeferredSmartAuthPrompt.
const TodayBanner = dynamic(() => import('./Today/TodayBanner'), { ssr: false });
const FunnelCapture = dynamic(() => import('./prepare/FunnelCapture'), { ssr: false });
const PwaRegister = dynamic(() => import('./PwaRegister'), { ssr: false });
const LegacySyncClient = dynamic(() => import('./Auth/LegacySyncClient'), { ssr: false });

export default function DeferredIslands() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const ric = (window as any).requestIdleCallback as
      | ((cb: () => void, opts?: { timeout: number }) => number)
      | undefined;
    const kick = () => {
      setReady(true);
      // Register the axios GET-cache interceptors after first paint;
      // requests fired before this simply miss the cache (unchanged data).
      void import('../lib/api-cache').catch(() => {});
    };
    if (ric) {
      const id = ric(kick, { timeout: 3000 });
      return () => (window as any).cancelIdleCallback?.(id);
    }
    const t = setTimeout(kick, 2500);
    return () => clearTimeout(t);
  }, []);

  if (!ready) return null;
  return (
    <>
      <LegacySyncClient />
      <PwaRegister />
      <TodayBanner />
      <FunnelCapture />
    </>
  );
}

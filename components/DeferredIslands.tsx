'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useSession } from 'next-auth/react';

// Non-critical global islands loaded only on idle / user interaction after
// initial paint so they never inflate initial JS or TBT.
const TodayBanner = dynamic(() => import('./Today/TodayBanner'), { ssr: false });
const FunnelCapture = dynamic(() => import('./prepare/FunnelCapture'), { ssr: false });
const PwaRegister = dynamic(() => import('./PwaRegister'), { ssr: false });
const LegacySyncClient = dynamic(() => import('./Auth/LegacySyncClient'), { ssr: false });

export default function DeferredIslands() {
  const { status } = useSession();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (ready) return;
    const kick = () => setReady(true);

    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;
    for (const ev of events) {
      window.addEventListener(ev, kick, { once: true, passive: true });
    }

    const timerId = setTimeout(kick, 11000);

    return () => {
      for (const ev of events) {
        window.removeEventListener(ev, kick);
      }
      clearTimeout(timerId);
    };
  }, [ready]);

  if (!ready) return null;
  return (
    <>
      {status === 'authenticated' ? <LegacySyncClient /> : null}
      <PwaRegister />
      <TodayBanner />
      <FunnelCapture />
    </>
  );
}

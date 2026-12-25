'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';

// Sonner's Toaster + CSS kept out of the initial bundle; mounted on first
// interaction or long idle so it never impacts initial load or TBT.
const Toaster = dynamic(() => import('sonner').then((m) => m.Toaster), { ssr: false });

export default function DeferredToaster() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (ready) return;
    const kick = () => setReady(true);
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;
    for (const ev of events) {
      window.addEventListener(ev, kick, { once: true, passive: true });
    }
    const t = setTimeout(kick, 11000);
    return () => {
      for (const ev of events) {
        window.removeEventListener(ev, kick);
      }
      clearTimeout(t);
    };
  }, [ready]);

  if (!ready) return null;
  return <Toaster richColors expand={true} position="top-center" />;
}

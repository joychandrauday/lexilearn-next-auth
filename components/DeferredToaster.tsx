'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';

// Sonner's Toaster + CSS kept out of the initial bundle; mounted on idle.
// Sonner queues toast() calls made before mount and renders them once the
// Toaster appears (verified in browser-nav-smoke / login toast test).
const Toaster = dynamic(() => import('sonner').then((m) => m.Toaster), { ssr: false });

export default function DeferredToaster() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const ric = (window as any).requestIdleCallback as
      | ((cb: () => void, opts?: { timeout: number }) => number)
      | undefined;
    if (ric) {
      const id = ric(() => setReady(true), { timeout: 3000 });
      return () => (window as any).cancelIdleCallback?.(id);
    }
    const t = setTimeout(() => setReady(true), 2500);
    return () => clearTimeout(t);
  }, []);

  if (!ready) return null;
  return <Toaster richColors expand={true} position="top-center" />;
}

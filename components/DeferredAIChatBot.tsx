'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';

// The AI chatbot (antd + framer-motion + axios) is the heaviest below-the-fold
// widget on every page. Load it only after the page is interactive so it does
// not compete with LCP/TBT on the initial render (Lighthouse bootup-time fix).
const AIChatBot = dynamic(() => import('./AIChatBot'), { ssr: false });

export default function DeferredAIChatBot() {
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
  return <AIChatBot />;
}

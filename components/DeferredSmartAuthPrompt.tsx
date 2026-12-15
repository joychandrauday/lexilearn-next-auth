'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';

// SmartAuthPrompt imports antd (Modal/Input/Button) + axios on every page,
// even though the prompt itself only appears for eligible visitors after
// load. Defer it to idle time (same pattern as DeferredAIChatBot) so it does
// not compete with hydration/LCP on the initial render.
const SmartAuthPrompt = dynamic(() => import('./Auth/SmartAuthPrompt'), { ssr: false });

export default function DeferredSmartAuthPrompt() {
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
  return <SmartAuthPrompt />;
}

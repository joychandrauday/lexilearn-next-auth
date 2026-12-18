'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { siteConfig, getStoredUserEmail } from '../lib/config/site';

// Load SmartAuthPrompt (antd Modal/Input/Button + axios) only when an explicit
// auth-request event fires or right before its 12s guest prompt window, and
// skip loading it completely for returning/dismissed visitors.
const SmartAuthPrompt = dynamic(() => import('./Auth/SmartAuthPrompt'), { ssr: false });

export default function DeferredSmartAuthPrompt() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (ready) return;

    const handleTrigger = () => setReady(true);
    window.addEventListener(siteConfig.events.requestAuth, handleTrigger);
    window.addEventListener(siteConfig.events.legacyRequestAuth, handleTrigger);

    let timer: ReturnType<typeof setTimeout> | null = null;
    const savedEmail = getStoredUserEmail();
    const dismissedUntil =
      localStorage.getItem(siteConfig.storageKeys.authDismissedUntil) ||
      localStorage.getItem(siteConfig.storageKeys.legacyAuthDismissedUntil);
    const recentlyDismissed = dismissedUntil && Date.now() < Number(dismissedUntil);

    if (!savedEmail && !recentlyDismissed && (window.location.pathname === '/' || window.location.pathname === '/dashboard')) {
      timer = setTimeout(() => setReady(true), 10000);
    }

    return () => {
      window.removeEventListener(siteConfig.events.requestAuth, handleTrigger);
      window.removeEventListener(siteConfig.events.legacyRequestAuth, handleTrigger);
      if (timer) clearTimeout(timer);
    };
  }, [ready]);

  if (!ready) return null;
  return <SmartAuthPrompt />;
}

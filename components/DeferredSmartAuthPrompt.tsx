'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { siteConfig } from '../lib/config/site';

// Load SmartAuthPrompt (antd Modal/Input/Button + axios) strictly on user
// interaction (auth-request event), keeping modal/antd/axios out of guest
// page loads and TBT.
const SmartAuthPrompt = dynamic(() => import('./Auth/SmartAuthPrompt'), { ssr: false });

export default function DeferredSmartAuthPrompt() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (ready) return;

    const handleTrigger = () => setReady(true);
    window.addEventListener(siteConfig.events.requestAuth, handleTrigger);
    window.addEventListener(siteConfig.events.legacyRequestAuth, handleTrigger);

    return () => {
      window.removeEventListener(siteConfig.events.requestAuth, handleTrigger);
      window.removeEventListener(siteConfig.events.legacyRequestAuth, handleTrigger);
    };
  }, [ready]);

  if (!ready) return null;
  return <SmartAuthPrompt />;
}

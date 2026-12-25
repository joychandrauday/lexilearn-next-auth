'use client';

import React, { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { siteConfig } from '../lib/config/site';
import {
  OWL_CONTEXT_EVENT,
  getOwlContext,
  type AskOwlRequestDetail,
} from '../lib/ai/page-context';
import type { OwlPageContext } from '../lib/ai/types';
import {
  OWL_PUSH_DELAY_MS,
  dismissPushNudge,
  getContextualPushNudge,
  hasMobileBottomNav,
  isPushDismissed,
  isPushSuppressedRoute,
  isTodayBannerVisible,
  markPushEngaged,
  type OwlPushNudge,
} from '../lib/ai/push-nudges';
import OwlFloatingButton from './AIChat/OwlFloatingButton';
import OwlPushBubble from './AIChat/OwlPushBubble';

// Code-split the heavy AI chatbot (antd + framer-motion + axios + markdown)
// completely out of the initial page bundle. Render only a lightweight
// icon-only launcher button + proactive push bubble until activated.
const AIChatBot = dynamic(() => import('./AIChatBot'), { ssr: false });

export default function DeferredAIChatBot() {
  const pathname = usePathname();
  const [loaded, setLoaded] = useState(false);
  const [pendingRequest, setPendingRequest] = useState<AskOwlRequestDetail | null>(null);
  const [activePush, setActivePush] = useState<OwlPushNudge | null>(null);
  const contextRef = useRef<OwlPageContext | null>(null);

  // Listen to global owl_bot:ask triggers & live page context updates before AIChatBot loads
  useEffect(() => {
    contextRef.current = getOwlContext();

    const handleContext = (e: Event) => {
      contextRef.current = (e as CustomEvent<OwlPageContext | null>).detail;
      // Hide push nudge immediately if user enters active live test mode
      if (contextRef.current?.surface === 'test_active') {
        setActivePush(null);
      }
    };

    const handleAskEvent = (e: Event) => {
      const detail = (e as CustomEvent<AskOwlRequestDetail>).detail;
      if (detail?.prompt) {
        setPendingRequest(detail);
      }
      markPushEngaged();
      setActivePush(null);
      setLoaded(true);
    };

    window.addEventListener(OWL_CONTEXT_EVENT, handleContext);
    window.addEventListener(siteConfig.bot.eventTrigger, handleAskEvent);
    window.addEventListener(siteConfig.bot.legacyEventTrigger, handleAskEvent);
    return () => {
      window.removeEventListener(OWL_CONTEXT_EVENT, handleContext);
      window.removeEventListener(siteConfig.bot.eventTrigger, handleAskEvent);
      window.removeEventListener(siteConfig.bot.legacyEventTrigger, handleAskEvent);
    };
  }, []);

  // Proactive idle push timer while chat drawer has not been opened yet
  useEffect(() => {
    if (loaded || isPushSuppressedRoute(pathname) || isPushDismissed()) {
      setActivePush(null);
      return;
    }

    let retryId: ReturnType<typeof setTimeout> | null = null;

    const tryShowPush = () => {
      if (loaded || isPushDismissed()) return;
      // Avoid overlapping mobile TodayBanner bottom card; wait a short cycle if open
      if (typeof window !== 'undefined' && window.innerWidth < 768 && isTodayBannerVisible()) {
        retryId = setTimeout(tryShowPush, 6000);
        return;
      }
      const candidate = getContextualPushNudge(getOwlContext() || contextRef.current, pathname);
      if (candidate) {
        setActivePush(candidate);
      }
    };

    const timerId = setTimeout(tryShowPush, OWL_PUSH_DELAY_MS);
    return () => {
      clearTimeout(timerId);
      if (retryId) clearTimeout(retryId);
    };
  }, [loaded, pathname]);

  if (pathname === '/pomodoro') {
    return null;
  }

  if (loaded) {
    return (
      <AIChatBot
        initialOpen
        initialPrompt={pendingRequest?.prompt || null}
        initialRequest={pendingRequest}
      />
    );
  }

  const bottomNavVisible = hasMobileBottomNav(pathname);

  const openChatFromFab = () => {
    markPushEngaged();
    setActivePush(null);
    setLoaded(true);
  };

  const acceptPushNudge = (nudge: OwlPushNudge) => {
    markPushEngaged();
    setActivePush(null);
    setPendingRequest({
      prompt: nudge.prompt,
      mode: nudge.mode || 'chat',
      context: getOwlContext() || undefined,
    });
    setLoaded(true);
  };

  const dismissPush = () => {
    dismissPushNudge();
    setActivePush(null);
  };

  return (
    <>
      {activePush && (
        <OwlPushBubble
          nudge={activePush}
          hasBottomNav={bottomNavVisible}
          onAccept={acceptPushNudge}
          onDismiss={dismissPush}
        />
      )}
      <OwlFloatingButton
        hasBottomNav={bottomNavVisible}
        hasUnreadPush={Boolean(activePush)}
        onClick={openChatFromFab}
      />
    </>
  );
}

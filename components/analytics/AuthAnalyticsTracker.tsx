'use client';

import { useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { trackGa4Event } from '../../lib/analytics/ga4';
import { trackPixelEvent } from '../../lib/analytics/pixel';

/**
 * Fires `signup` or `login` once per OAuth sign-in after the callback redirect
 * lands, using the server-determined `authEvent` + `authEventId` on the session.
 */
export default function AuthAnalyticsTracker() {
  const { data: session, status } = useSession();

  useEffect(() => {
    if (status !== 'authenticated' || !session) return;
    const authEvent = (session as any).authEvent as 'signup' | 'login' | undefined;
    const authMethod = ((session as any).authMethod as string | undefined) || 'google';
    const authEventId = (session as any).authEventId as string | undefined;

    if (!authEvent || !authEventId) return;

    const storageKey = `owl_auth_evt_${authEventId}`;
    try {
      if (localStorage.getItem(storageKey) || sessionStorage.getItem(storageKey)) return;
      localStorage.setItem(storageKey, '1');
      sessionStorage.setItem(storageKey, '1');
    } catch {
      /* ignore storage errors */
    }

    if (authEvent === 'signup') {
      trackGa4Event('signup', { method: authMethod });
      trackPixelEvent('CompleteRegistration', { method: authMethod });
    } else if (authEvent === 'login') {
      trackGa4Event('login', { method: authMethod });
    }
  }, [session, status]);

  return null;
}

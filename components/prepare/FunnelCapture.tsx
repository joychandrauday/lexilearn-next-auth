'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { trackGa4Event } from '../../lib/analytics/ga4';

const TOUCH_KEY = 'owlprep-first-touch';
const POSTED_KEY = 'owlprep-funnel-posted';

function referrerSource(): string {
  try {
    const ref = document.referrer || '';
    if (!ref) return '';
    const host = new URL(ref).hostname.replace(/^www\./, '');
    return host;
  } catch {
    return '';
  }
}

/**
 * First-touch capture (Facebook funnel) + prepare_view analytics.
 * Stores utm/referrer once in localStorage; when a session exists, posts it
 * to the profile (server keeps the first value only).
 */
export default function FunnelCapture() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const viewedRef = useRef<string | null>(null);

  // prepare_view event (Phase 6 funnel: prepare_view → topic_test_start → mock_complete)
  useEffect(() => {
    if (!pathname || !pathname.startsWith('/prepare')) return;
    if (viewedRef.current === pathname) return;
    viewedRef.current = pathname;
    try {
      trackGa4Event('concept_view', { source: 'prepare_funnel', path: pathname });
    } catch {
      /* analytics must never break the page */
    }
  }, [pathname]);

  // First-touch capture
  useEffect(() => {
    try {
      if (!localStorage.getItem(TOUCH_KEY)) {
        const params = new URLSearchParams(window.location.search);
        const source = params.get('utm_source') || '';
        const medium = params.get('utm_medium') || '';
        const campaign = params.get('utm_campaign') || '';
        const refHost = referrerSource();
        if (source || medium || campaign || refHost) {
          localStorage.setItem(
            TOUCH_KEY,
            JSON.stringify({
              source: source || refHost,
              medium,
              campaign,
              at: new Date().toISOString(),
            })
          );
        }
      }
    } catch {
      /* ignore */
    }
  }, [pathname]);

  // Post to profile once logged in
  useEffect(() => {
    const email = session?.user?.email;
    if (!email) return;
    try {
      if (localStorage.getItem(POSTED_KEY)) return;
      const raw = localStorage.getItem(TOUCH_KEY);
      if (!raw) return;
      const touch = JSON.parse(raw);
      fetch('/api/prepare/funnel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: touch.source || '', medium: touch.medium || '', campaign: touch.campaign || '' }),
      })
        .then((r) => {
          if (r.ok) localStorage.setItem(POSTED_KEY, '1');
        })
        .catch(() => {});
    } catch {
      /* ignore */
    }
  }, [session]);

  return null;
}

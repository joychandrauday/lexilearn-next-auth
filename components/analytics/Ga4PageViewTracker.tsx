'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

declare global {
  interface Window {
    gtag?: (...args: any[]) => void;
    dataLayer?: any[];
  }
}

/**
 * Emits a deterministic GA4 `page_view` on initial load and every App Router
 * navigation (including post-OAuth redirects and client-side router.push),
 * preventing `(not set)` landing pages when events fire around redirects.
 */
export default function Ga4PageViewTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastUrlRef = useRef<string>('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const qs = searchParams?.toString();
    const pagePath = qs ? `${pathname}?${qs}` : pathname || '/';
    if (lastUrlRef.current === pagePath) return;
    lastUrlRef.current = pagePath;

    const payload = {
      page_path: pagePath,
      page_location: window.location.href,
      page_title: document.title || '',
    };

    if (typeof window.gtag === 'function') {
      window.gtag('event', 'page_view', payload);
    } else if (Array.isArray(window.dataLayer)) {
      window.dataLayer.push({ event: 'page_view', ...payload });
    }
  }, [pathname, searchParams]);

  return null;
}

'use client';

import { useEffect } from 'react';

declare global {
  interface Window {
    gtag?: (...args: any[]) => void;
    dataLayer?: any[];
    fbq?: (...args: any[]) => void;
    _fbq?: any;
  }
}

interface Props {
  gaMeasurementId: string;
  metaPixelId: string;
}

/**
 * Loads third-party GA4 & Meta Pixel scripts only after the page reaches idle
 * or on first user interaction, keeping ~265 KB of third-party JS out of the
 * critical LCP / TBT window while preserving queued dataLayer events.
 */
export default function DeferredAnalyticsScripts({ gaMeasurementId, metaPixelId }: Props) {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let loaded = false;

    const inject = () => {
      if (loaded) return;
      loaded = true;
      cleanup();

      if (gaMeasurementId) {
        window.dataLayer = window.dataLayer || [];
        if (typeof window.gtag !== 'function') {
          window.gtag = function gtag() {
            // eslint-disable-next-line prefer-rest-params
            window.dataLayer!.push(arguments);
          };
        }
        window.gtag('js', new Date());
        window.gtag('config', gaMeasurementId, { send_page_view: false });

        const s = document.createElement('script');
        s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaMeasurementId)}`;
        s.async = true;
        document.head.appendChild(s);
      }

      if (metaPixelId) {
        if (!window.fbq) {
          const n: any = function () {
            // eslint-disable-next-line prefer-rest-params
            n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
          };
          window.fbq = n;
          if (!window._fbq) window._fbq = n;
          n.push = n;
          n.loaded = true;
          n.version = '2.0';
          n.queue = [];
        }
        const ps = document.createElement('script');
        ps.src = 'https://connect.facebook.net/en_US/fbevents.js';
        ps.async = true;
        document.head.appendChild(ps);
        window.fbq?.('init', metaPixelId);
        window.fbq?.('track', 'PageView');
      }
    };

    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;
    const onInteract = () => inject();
    for (const ev of events) {
      window.addEventListener(ev, onInteract, { once: true, passive: true });
    }

    let timerId: ReturnType<typeof setTimeout> | undefined;

    const scheduleIdle = () => {
      timerId = setTimeout(inject, 12000);
    };

    if (document.readyState === 'complete') {
      scheduleIdle();
    } else {
      window.addEventListener('load', scheduleIdle, { once: true });
    }

    function cleanup() {
      for (const ev of events) {
        window.removeEventListener(ev, onInteract);
      }
      window.removeEventListener('load', scheduleIdle);
      if (timerId !== undefined) clearTimeout(timerId);
    }

    return cleanup;
  }, [gaMeasurementId, metaPixelId]);

  return null;
}

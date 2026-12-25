export type Ga4EventName =
  | 'login'
  | 'daily10_start'
  | 'daily10_complete'
  | 'concept_view'
  | 'concept_answer'
  | 'mistake_review'
  | 'circular_view'
  | 'lead_submit'
  | 'signup'
  | 'onboarding_complete'
  | 'streak_freeze_used'
  | 'streak_extend'
  | 'reminder_optin'
  | 'mistake_review_complete'
  | 'mock_start'
  | 'mock_complete'
  | 'live_join'
  | 'live_start'
  | 'live_complete'
  | 'plan_view'
  | 'plan_task_complete'
  | 'mistake_due_view'
  | 'challenge_create'
  | 'challenge_accept';

declare global {
  interface Window {
    gtag?: (...args: any[]) => void;
    dataLayer?: any[];
    __owlprepEvents?: Array<{ event: string; params?: Record<string, any>; ts: number }>;
  }
}

export function trackGa4Event(
  event: Ga4EventName,
  params?: Record<string, string | number | boolean | undefined>
) {
  if (typeof window === 'undefined') return;
  try {
    window.__owlprepEvents = window.__owlprepEvents || [];
    window.__owlprepEvents.push({ event, params, ts: Date.now() });

    if (typeof window.gtag === 'function') {
      window.gtag('event', event, params || {});
    } else if (Array.isArray(window.dataLayer)) {
      window.dataLayer.push({ event, ...(params || {}) });
    }

    // Mirror into first-party analytics so the admin dashboard has data even
    // when GA4 is blocked by an ad blocker.
    const payload = JSON.stringify({
      name: event,
      path: window.location?.pathname || '',
      referrer: document?.referrer || '',
      params: params || {},
    });
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      navigator.sendBeacon('/api/events', new Blob([payload], { type: 'application/json' }));
    } else {
      void fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    // Analytics must never interrupt UX
  }
}

export type Ga4EventName =
  | 'daily10_start'
  | 'daily10_complete'
  | 'concept_answer'
  | 'circular_view'
  | 'lead_submit'
  | 'signup'
  | 'mock_start'
  | 'mock_complete';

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
  } catch {
    // Analytics must never interrupt UX
  }
}

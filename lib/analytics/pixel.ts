export type MetaPixelEvent = 'Lead' | 'CompleteRegistration' | 'PageView';

declare global {
  interface Window {
    fbq?: (...args: any[]) => void;
    _fbq?: any;
  }
}

export function trackPixelEvent(
  event: MetaPixelEvent,
  params?: Record<string, string | number | boolean>
) {
  if (typeof window === 'undefined') return;
  try {
    if (typeof window.fbq === 'function') {
      if (params && Object.keys(params).length > 0) {
        window.fbq('track', event, params);
      } else {
        window.fbq('track', event);
      }
    }
  } catch {
    // Pixel tracking must never interrupt UX
  }
}

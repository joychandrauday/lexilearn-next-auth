'use client';

import type { OwlPageContext } from './types';
import { siteConfig } from '../config/site';

export const OWL_CONTEXT_EVENT = 'owl_bot:context';

export interface AskOwlRequestDetail {
  prompt: string;
  context?: Partial<OwlPageContext>;
  mode?: 'chat' | 'quiz';
}

declare global {
  interface Window {
    __owlPageContext?: OwlPageContext | null;
  }
}

export function publishOwlContext(ctx: OwlPageContext | null): void {
  if (typeof window === 'undefined') return;
  window.__owlPageContext = ctx;
  window.dispatchEvent(new CustomEvent(OWL_CONTEXT_EVENT, { detail: ctx }));
}

export function getOwlContext(): OwlPageContext | null {
  if (typeof window === 'undefined') return null;
  return window.__owlPageContext || null;
}

export function askOwlAI(detail: AskOwlRequestDetail): void {
  if (typeof window === 'undefined') return;
  const mergedContext: OwlPageContext | undefined = detail.context
    ? {
        ...(window.__owlPageContext || {}),
        ...detail.context,
        route: detail.context.route || window.location.pathname,
      }
    : window.__owlPageContext || { route: window.location.pathname, surface: 'general' };

  if (detail.context) {
    publishOwlContext(mergedContext);
  }

  const payload = { ...detail, context: mergedContext };
  window.dispatchEvent(new CustomEvent(siteConfig.bot.eventTrigger, { detail: payload }));
  window.dispatchEvent(new CustomEvent(siteConfig.bot.legacyEventTrigger, { detail: payload }));
}

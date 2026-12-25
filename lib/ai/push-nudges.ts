'use client';

import type { OwlPageContext } from './types';

export const OWL_PUSH_DELAY_MS = 18_000;
const PUSH_DISMISS_SESSION_KEY = 'owl_ai_push_dismissed_v1';
const PUSH_ENGAGED_SESSION_KEY = 'owl_ai_push_engaged_v1';

export interface OwlPushNudge {
  badge: string;
  message: string;
  ctaLabel: string;
  prompt: string;
  mode?: 'chat' | 'quiz';
}

export function isPushSuppressedRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return (
    pathname === '/pomodoro' ||
    pathname === '/admin' ||
    pathname.startsWith('/admin/')
  );
}

export function hasMobileBottomNav(pathname: string | null | undefined): boolean {
  if (!pathname) return true;
  if (pathname === '/pomodoro' || pathname === '/admin' || pathname.startsWith('/admin/')) {
    return false;
  }
  // Standard routes have BottomNav; /bank-ad-60* has BankAdNav fixed at bottom-0 on <md
  return true;
}

export function isPushDismissed(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return Boolean(
      sessionStorage.getItem(PUSH_DISMISS_SESSION_KEY) ||
        sessionStorage.getItem(PUSH_ENGAGED_SESSION_KEY)
    );
  } catch {
    return false;
  }
}

export function dismissPushNudge(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(PUSH_DISMISS_SESSION_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

export function markPushEngaged(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(PUSH_ENGAGED_SESSION_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

/**
 * Checks whether TodayBanner bottom sheet is currently visible on mobile
 * so the proactive Owl AI push bubble never overlaps it on small screens.
 */
export function isTodayBannerVisible(): boolean {
  if (typeof document === 'undefined') return false;
  return Boolean(document.querySelector('[role="dialog"][aria-label="আজকের দিন"]'));
}

export function getContextualPushNudge(
  ctx: OwlPageContext | null,
  pathname: string | null | undefined
): OwlPushNudge | null {
  if (isPushSuppressedRoute(pathname)) return null;
  if (ctx?.surface === 'test_active') return null;

  const topicName = ctx?.topicLabelBn || ctx?.entity?.title || '';

  switch (ctx?.surface) {
    case 'topic_hub':
      return {
        badge: topicName ? topicName.slice(0, 26) : 'টপিক সহায়ক',
        message: `${topicName || 'এই টপিকের'} হাই-ইল্ড শর্ট নোট বা ১টা কুইজ নিতে চান?`,
        ctaLabel: 'শর্ট নোট দেখুন',
        prompt: `${topicName || 'এই টপিক'} থেকে বিসিএস ও ব্যাংক পরীক্ষার সবচেয়ে গুরুত্বপূর্ণ নিয়ম, ট্র্যাপ ও মনে রাখার কৌশল দিন।`,
        mode: 'chat',
      };

    case 'test_review':
      return {
        badge: 'টেস্ট রিভিউ',
        message: 'ভুল হওয়া প্রশ্নগুলোর মূল কারণ ও মনে রাখার ট্রিক বুঝতে চান?',
        ctaLabel: 'ব্যাখ্যা নিন',
        prompt:
          'এই প্রশ্নে ভুল এড়ানোর মূল কনসেপ্ট ও সঠিক উত্তর আলাদা করার শর্টকাট বুঝিয়ে দিন।',
        mode: 'chat',
      };

    case 'mistake_review':
      return {
        badge: 'ভুলের খাতা',
        message: 'আজকের বাকি ভুলগুলো দ্রুত ঝালিয়ে নিতে একটা শর্ট প্ল্যান দিই?',
        ctaLabel: 'প্ল্যান তৈরি করুন',
        prompt:
          'আমার বাকি থাকা ভুলগুলো দ্রুত কাটিয়ে ওঠার জন্য একটি সংক্ষিপ্ত অ্যাকশন প্ল্যান দিন।',
        mode: 'chat',
      };

    case 'circulars':
      return {
        badge: 'সার্কুলার গাইড',
        message: 'চলমান সার্কুলারে আবেদনের অগ্রাধিকার ও প্রস্তুতি কৌশল জানতে চান?',
        ctaLabel: 'পরামর্শ নিন',
        prompt:
          'চলমান সরকারি ও ব্যাংক সার্কুলারগুলোর মধ্যে কোনটিতে আমার অগ্রাধিকার দেওয়া উচিত ও কীভাবে প্রস্তুতি নেব?',
        mode: 'chat',
      };

    case 'planner':
      return {
        badge: 'স্টাডি প্ল্যানার',
        message: 'দুর্বল টপিক ও বাকি ভুল মিলিয়ে আজকের রুটিন সাজিয়ে দেব?',
        ctaLabel: 'রুটিন সাজান',
        prompt:
          'আমার দুর্বল টপিক ও ভুলের খাতার ওপর ভিত্তি করে আজকের সেরা ৩টি প্রস্তুতি টাস্ক সাজিয়ে দিন।',
        mode: 'chat',
      };

    case 'daily_capsule':
    case 'news_archive':
      return {
        badge: 'সাম্প্রতিক তথ্য',
        message: 'আজকের তথ্যগুলো থেকে পরীক্ষায় আসার মতো ১টি কুইজ দেবেন?',
        ctaLabel: 'কুইজ খেলুন',
        prompt:
          'আজকের সাম্প্রতিক সাধারণ জ্ঞান ও গুরুত্বপূর্ণ তথ্যের ওপর ভিত্তি করে একটি MCQ কুইজ দিন।',
        mode: 'quiz',
      };

    case 'notebook':
      return {
        badge: 'স্মার্ট নোটবুক',
        message: 'আপনার নোটগুলোর ওপর ভিত্তি করে একটি রিভিশন কুইজ নিতে চান?',
        ctaLabel: 'কুইজ শুরু করুন',
        prompt: 'আমার সাম্প্রতিক নোটবুক ও প্রস্তুতি ফোকাস অনুযায়ী ১টি রিভিশন MCQ কুইজ দিন।',
        mode: 'quiz',
      };

    default:
      if (pathname?.startsWith('/words')) {
        return {
          badge: 'ভোকাবুলারি মেন্টর',
          message: 'শব্দগুলোর নেমোনিক, সমার্থক ও পরীক্ষার ট্র্যাপ জানতে চান?',
          ctaLabel: 'সাহায্য নিন',
          prompt:
            'বিসিএস ও ব্যাংক পরীক্ষার হাই-ফ্রিকোয়েন্সি ভোকাবুলারি মনে রাখার সেরা নেমোনিক কৌশল দিন।',
          mode: 'chat',
        };
      }
      return {
        badge: 'পড়াশোনার সহকারী',
        message: 'কোনো টপিক, শর্টকাট বা বিগত প্রশ্নের ব্যাখ্যা লাগলে জিজ্ঞেস করুন।',
        ctaLabel: 'জিজ্ঞেস করুন',
        prompt:
          'আমার দুর্বল টপিক ও বিসিএস-ব্যাংক প্রস্তুতির জন্য আজ কোন ৩টি বিষয়ে সবচেয়ে বেশি গুরুত্ব দেওয়া উচিত?',
        mode: 'chat',
      };
  }
}

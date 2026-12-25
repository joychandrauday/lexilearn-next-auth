'use client';

import React, { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useSession } from 'next-auth/react';

const RetentionStrip = dynamic(() => import('./RetentionStrip'), { ssr: false });
const SampleStudyDesk = dynamic(() => import('./SampleStudyDesk'), {
  ssr: false,
  loading: () => (
    <section aria-label="স্টাডি ডেস্ক প্রিভিউ" className="py-12 md:py-16 bg-[#FFF9EE]/40 border-b border-[#C5A880]/40">
      <div className="max-w-5xl mx-auto px-4">
        <div className="rounded-3xl border border-[#C5A880]/50 bg-white p-6 min-h-[420px]" />
      </div>
    </section>
  ),
});
const FeedbackRequestForm = dynamic(() => import('../Feedback/FeedbackRequestForm'), {
  ssr: false,
  loading: () => (
    <div className="rounded-3xl border border-[#C5A880]/60 bg-white p-6 min-h-[380px]" />
  ),
});

/**
 * Only loads RetentionStrip chunk when the visitor is authenticated,
 * keeping guest home JS free of retention strip + GA4 tracking code.
 */
export function LazyRetentionStrip() {
  const { status } = useSession();
  if (status !== 'authenticated') return null;
  return <RetentionStrip />;
}

/**
 * Mounts heavy below-the-fold interactive components only when scrolled within
 * 600px of the viewport or after idle, keeping them out of initial hydration
 * and mobile TBT while avoiding CLS with fixed min-height placeholders.
 */
export function LazyBelowFold({
  children,
  minHeightClass = 'min-h-[380px]',
}: {
  children: React.ReactNode;
  minHeightClass?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (visible) return;
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '600px 0px' }
    );
    observer.observe(el);

    return () => observer.disconnect();
  }, [visible]);

  return (
    <div ref={hostRef} className={visible ? undefined : minHeightClass}>
      {visible ? children : null}
    </div>
  );
}

export function LazySampleStudyDesk() {
  return (
    <LazyBelowFold minHeightClass="min-h-[480px]">
      <SampleStudyDesk />
    </LazyBelowFold>
  );
}

export function LazyFeedbackRequestForm() {
  return (
    <LazyBelowFold minHeightClass="min-h-[380px]">
      <FeedbackRequestForm />
    </LazyBelowFold>
  );
}

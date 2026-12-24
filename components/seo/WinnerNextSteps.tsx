import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export interface RelatedTopicLink {
  label: string;
  desc: string;
  href: string;
}

export default function WinnerNextSteps({
  title = 'পরবর্তী ধাপ',
  primaryCta,
  secondaryCta,
  relatedTopics,
}: {
  title?: string;
  primaryCta: { label: string; href: string };
  secondaryCta?: { label: string; href: string };
  relatedTopics: RelatedTopicLink[];
}) {
  return (
    <section
      aria-label={title}
      className="mt-8 rounded-2xl border border-[#C5A880]/60 bg-[#FFF9EE] p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="m-0 text-base sm:text-lg font-black text-[#1A2E2A]">{title}</h2>
          <p className="m-0 mt-0.5 text-xs text-[#1A2E2A]/70">
            শেখার পরের ধাপে এগিয়ে যান এবং সম্পর্কিত টপিকগুলো অনুশীলন করুন।
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href={primaryCta.href}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0B5A54] hover:bg-[#0F766E] text-[#FFF9EE] text-xs font-black inline-flex items-center gap-1.5 no-underline transition-colors"
          >
            <span>{primaryCta.label}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
          {secondaryCta && (
            <Link
              href={secondaryCta.href}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-[#C5A880]/70 bg-white hover:bg-[#FAF8F3] text-[#1A2E2A] text-xs font-bold inline-flex items-center no-underline transition-colors"
            >
              {secondaryCta.label}
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#C5A880]/40">
        {relatedTopics.slice(0, 3).map((item) => (
          <Link
            key={item.href + item.label}
            href={item.href}
            className="rounded-xl border border-[#C5A880]/50 bg-white hover:border-[#0B5A54] p-3.5 no-underline transition-colors flex flex-col justify-between gap-1.5"
          >
            <span className="text-xs font-black text-[#1A2E2A]">{item.label}</span>
            <span className="text-[11px] text-[#1A2E2A]/70 leading-snug">{item.desc}</span>
            <span className="text-[11px] font-bold text-[#0B5A54] mt-1">দেখুন →</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

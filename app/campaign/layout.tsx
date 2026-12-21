import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildCanonicalAlternates } from '../../lib/seo/metadata';

export const metadata: Metadata = {
  title: 'বিসিএস সার্ভাইভার — শব্দভাণ্ডার ক্যাম্পেইন ও লেভেল চ্যালেঞ্জ',
  description:
    'উপজেলা লাইব্রেরি থেকে বাংলাদেশ সচিবালয় পর্যন্ত প্রতিটি ধাপে ইংরেজি চ্যালেঞ্জ জিতে ক্যাডার পদে এগিয়ে যান।',
  alternates: buildCanonicalAlternates('/campaign'),
};

export default function CampaignLayout({ children }: { children: ReactNode }) {
  return children;
}

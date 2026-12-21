import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildCanonicalAlternates } from '../../lib/seo/metadata';

export const metadata: Metadata = {
  title: 'নতুন শব্দ যোগ করুন — ইংরেজি ভোকাবুলারি ও বাংলা শব্দকোষ',
  description:
    'নতুন ইংরেজি শব্দ বা বাংলা শব্দের উৎস যোগ করুন: লেখামাত্র অর্থ, বাংলা অনুবাদ, উচ্চারণ ও AI নেমোনিক স্বয়ংক্রিয়ভাবে যুক্ত হবে।',
  alternates: buildCanonicalAlternates('/add'),
};

export default function AddWordLayout({ children }: { children: ReactNode }) {
  return children;
}

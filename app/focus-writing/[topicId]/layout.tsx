import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'ফোকাস রাইটিং স্টুডিও',
  description: 'ফোকাস রাইটিং টপিকের মূল রচনা পড়ে নিজের খসড়া লিখুন এবং AI মূল্যায়ন পান।',
  robots: { index: false, follow: false },
};

export default function FocusTopicStudioLayout({ children }: { children: ReactNode }) {
  return children;
}

import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildCanonicalAlternates } from '../../../lib/seo/metadata';

export const metadata: Metadata = {
  // absolute: the root title template does not reach two layout levels down.
  title: { absolute: 'বাংলা সমার্থক শব্দ কোষ — বিসিএস ও চাকরি পরীক্ষার শব্দভাণ্ডার | OwlPrep (Grow With Owl)' },
  description:
    'অগ্নি, জল, আকাশ, পৃথিবীসহ বিসিএস ও চাকরির পরীক্ষায় বারবার আসা সমার্থক শব্দের তালিকা ও ইন্টারেক্টিভ কুইজ।',
  alternates: buildCanonicalAlternates('/bangla/somarthok'),
};

export default function SomarthokLayout({ children }: { children: ReactNode }) {
  return children;
}

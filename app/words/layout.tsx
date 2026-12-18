import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import JsonLd from '../../components/seo/JsonLd';
import { buildCanonicalAlternates, buildOgMetadata } from '../../lib/seo/metadata';
import { buildBreadcrumbSchema } from '../../lib/seo/schema';

export const metadata: Metadata = {
  title: 'ইংরেজি ভোকাবুলারি ও বিগত পরীক্ষার শব্দভাণ্ডার',
  description:
    'বিসিএস ও ব্যাংক পরীক্ষার ইংরেজি শব্দভাণ্ডার: অর্থ, বাংলা অর্থ, সমার্থক-বিপরীত শব্দ, বারন ৩৩৩ ডেক, পরীক্ষার ট্যাগ ও ব্যক্তিগত সংরক্ষিত শব্দ।',
  alternates: buildCanonicalAlternates('/words'),
  openGraph: buildOgMetadata({
    title: 'ইংরেজি ভোকাবুলারি ও বিগত পরীক্ষার শব্দভাণ্ডার',
    description:
      'বিসিএস ও ব্যাংক পরীক্ষার ইংরেজি শব্দভাণ্ডার: অর্থ, বাংলা অর্থ, সমার্থক-বিপরীত শব্দ, বারন ৩৩৩ ডেক ও পরীক্ষার ট্যাগ।',
    path: '/words',
    badge: 'ইংরেজি ভোকাবুলারি',
  }),
};

export default function WordsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'হোম', url: '/' },
          { name: 'ইংরেজি ভোকাবুলারি', url: '/words' },
        ])}
      />
      {children}
    </>
  );
}

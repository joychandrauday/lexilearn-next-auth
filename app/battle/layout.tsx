import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import JsonLd from '../../components/seo/JsonLd';
import { buildBreadcrumbSchema } from '../../lib/seo/schema';

export const metadata: Metadata = {
  title: '১ vs ১ কুইজ ব্যাটল',
  description:
    'বিসিএস ও ব্যাংক প্রস্তুতির প্রশ্নে এক বনাম এক কুইজ ব্যাটল খেলুন, দ্রুত উত্তর দিন এবং নিজের প্রস্তুতি যাচাই করুন।',
  alternates: {
    canonical: 'https://growwithowl.com/battle',
    languages: { 'bn-BD': 'https://growwithowl.com/battle', bn: 'https://growwithowl.com/battle' },
  },
  openGraph: {
    title: '১ vs ১ কুইজ ব্যাটল',
    description:
      'বিসিএস ও ব্যাংক প্রস্তুতির প্রশ্নে এক বনাম এক কুইজ ব্যাটল খেলুন ও প্রস্তুতি যাচাই করুন।',
    url: 'https://growwithowl.com/battle',
    type: 'website',
  },
};

export default function BattleLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'হোম', url: '/' },
          { name: '১ vs ১ কুইজ ব্যাটল', url: '/battle' },
        ])}
      />
      {children}
    </>
  );
}

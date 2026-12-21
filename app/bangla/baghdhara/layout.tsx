import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import JsonLd from '../../../components/seo/JsonLd';
import { buildBreadcrumbSchema } from '../../../lib/seo/schema';

export const metadata: Metadata = {
  // absolute: the root title template does not reach two layout levels down.
  title: { absolute: 'বাংলা বাগধারা কোষ অর্থসহ | OwlPrep (Grow With Owl)' },
  description:
    'বিসিএস, ব্যাংক ও সরকারি চাকরির বিগত পরীক্ষার বাংলা বাগধারা: অর্থ, উদাহরণ, ফ্ল্যাশকার্ড ও কুইজসহ প্রস্তুতি।',
  alternates: {
    canonical: 'https://growwithowl.com/bangla/baghdhara',
    languages: { 'bn-BD': 'https://growwithowl.com/bangla/baghdhara', bn: 'https://growwithowl.com/bangla/baghdhara' },
  },
  openGraph: {
    title: 'বাংলা বাগধারা কোষ অর্থসহ',
    description:
      'বিসিএস, ব্যাংক ও সরকারি চাকরির বিগত পরীক্ষার বাংলা বাগধারা: অর্থ, উদাহরণ, ফ্ল্যাশকার্ড ও কুইজ।',
    url: 'https://growwithowl.com/bangla/baghdhara',
    type: 'website',
  },
};

export default function BaghdharaLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'হোম', url: '/' },
          { name: 'প্রস্তুতি', url: '/prepare' },
          { name: 'বাংলা বাগধারা কোষ', url: '/bangla/baghdhara' },
        ])}
      />
      {children}
    </>
  );
}

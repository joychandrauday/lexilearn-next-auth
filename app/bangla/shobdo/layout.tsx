import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import JsonLd from '../../../components/seo/JsonLd';
import { buildCanonicalAlternates, buildOgMetadata } from '../../../lib/seo/metadata';
import { buildBreadcrumbSchema } from '../../../lib/seo/schema';

export const metadata: Metadata = {
  // absolute: the root title template does not reach two layout levels down.
  title: { absolute: 'বাংলা শব্দের উৎস ও ব্যুৎপত্তি | OwlPrep (Grow With Owl)' },
  description:
    'পর্তুগিজ, আরবি, ফারসি, তুর্কি, ওলন্দাজ, ফরাসি, তৎসম ও তদ্ভব শব্দের উৎস: বাংলা শব্দকোষ ও বিগত বিসিএস-ব্যাংক প্রশ্নকোষ।',
  alternates: buildCanonicalAlternates('/bangla/shobdo'),
  openGraph: buildOgMetadata({
    title: 'বাংলা শব্দের উৎস ও ব্যুৎপত্তি',
    description:
      'পর্তুগিজ, আরবি, ফারসি, তুর্কি, ওলন্দাজ, ফরাসি, তৎসম ও তদ্ভব শব্দের উৎস ও বিগত পরীক্ষার প্রশ্নকোষ।',
    path: '/bangla/shobdo',
    badge: 'বাংলা ব্যাকরণ',
  }),
};

export default function ShobdoLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'হোম', url: '/' },
          { name: 'প্রস্তুতি', url: '/prepare' },
          { name: 'বাংলা শব্দের উৎস', url: '/bangla/shobdo' },
        ])}
      />
      {children}
    </>
  );
}

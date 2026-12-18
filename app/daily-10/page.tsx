import type { Metadata } from 'next';
import Daily10Client from '../../components/Daily10/Daily10Client';
import JsonLd from '../../components/seo/JsonLd';
import { buildBreadcrumbSchema } from '../../lib/seo/schema';

export const metadata: Metadata = {
  title: 'আজকের ১০ — প্রতিদিন ১০টা বিগত বছরের প্রশ্ন',
  description:
    'প্রতিদিন সবার জন্য একই ১০টা প্রশ্ন — বিগত বছরের প্রশ্নব্যাংক থেকে বাংলা, ইংরেজি, সাধারণ জ্ঞান, গণিত ও যুক্তি। স্কোর, স্ট্রিক আর লিডারবোর্ডসহ।',
  alternates: {
    canonical: 'https://growwithowl.com/daily-10',
    languages: { 'bn-BD': 'https://growwithowl.com/daily-10', bn: 'https://growwithowl.com/daily-10' },
  },
  openGraph: {
    title: 'আজকের ১০ — প্রতিদিন ১০টা বিগত বছরের প্রশ্ন',
    description:
      'সবার জন্য একই ১০টা প্রশ্ন, প্রতিদিন। স্কোর দিন, স্ট্রিক রাখুন, লিডারবোর্ডে উঠুন।',
    url: 'https://growwithowl.com/daily-10',
    siteName: 'OwlPrep by Grow With Owl',
    locale: 'bn_BD',
    type: 'website',
    images: [
      {
        url: 'https://growwithowl.com/og-image.png',
        width: 1200,
        height: 630,
        alt: 'OwlPrep — আজকের ১০ বিগত বছরের প্রশ্ন',
      },
    ],
  },
};

export default function Daily10Page() {
  return (
    <>
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'হোম', url: '/' },
          { name: 'আজকের ১০', url: '/daily-10' },
        ])}
      />
      <Daily10Client />
    </>
  );
}

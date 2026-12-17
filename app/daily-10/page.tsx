import type { Metadata } from 'next';
import Daily10Client from '../../components/Daily10/Daily10Client';

export const metadata: Metadata = {
  title: 'আজকের ১০ — প্রতিদিন ১০টা বিগত বছরের প্রশ্ন',
  description:
    'প্রতিদিন সবার জন্য একই ১০টা প্রশ্ন — বিগত বছরের প্রশ্নব্যাংক থেকে বাংলা, ইংরেজি, সাধারণ জ্ঞান, গণিত ও যুক্তি। স্কোর, স্ট্রিক আর লিডারবোর্ডসহ।',
  alternates: { canonical: 'https://growwithowl.com/daily-10' },
  openGraph: {
    title: 'আজকের ১০ — প্রতিদিন ১০টা বিগত বছরের প্রশ্ন | OwlPrep',
    description:
      'সবার জন্য একই ১০টা প্রশ্ন, প্রতিদিন। স্কোর দাও, স্ট্রিক রাখো, লিডারবোর্ডে উঠো।',
    url: 'https://growwithowl.com/daily-10',
    siteName: 'OwlPrep by Grow With Owl',
    locale: 'bn_BD',
    type: 'website',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'OwlPrep — বিসিএস ও ব্যাংক প্রস্তুতি',
      },
    ],
  },
};

export default function Daily10Page() {
  return <Daily10Client />;
}

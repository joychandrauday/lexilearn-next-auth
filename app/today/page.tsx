import { redirect } from 'next/navigation';
import { todayDhaka } from '../../lib/date-dhaka';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'আজকের দিন',
  description:
    'প্রতিদিনের গুরুত্বপূর্ণ দিন, জাতীয় দিবস ও তারিখভিত্তিক GK — বিগত বছরের প্রশ্নসহ আজকের দিনের পেজে যান।',
  alternates: {
    canonical: 'https://growwithowl.com/today',
    languages: { 'bn-BD': 'https://growwithowl.com/today', bn: 'https://growwithowl.com/today' },
  },
};

export default function TodayIndexPage() {
  redirect(`/today/${todayDhaka()}`);
}

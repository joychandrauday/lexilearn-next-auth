import '../styles/globals.css';
import { Suspense, type ReactNode } from 'react';
import Providers from '../components/Provider';
import Navbar from '../components/Navbar';
import BottomNav from '../components/BottomNav';
import DeferredAIChatBot from '../components/DeferredAIChatBot';
import DeferredSmartAuthPrompt from '../components/DeferredSmartAuthPrompt';
import DeferredIslands from '../components/DeferredIslands';
import Ga4PageViewTracker from '../components/analytics/Ga4PageViewTracker';
import AuthAnalyticsTracker from '../components/analytics/AuthAnalyticsTracker';
import DeferredAnalyticsScripts from '../components/analytics/DeferredAnalyticsScripts';
import { Hind_Siliguri } from 'next/font/google';
import DeferredToaster from '../components/DeferredToaster';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  metadataBase: new URL('https://growwithowl.com'),
  title: {
    default: 'OwlPrep — বিসিএস, ব্যাংক ও সরকারি চাকরি প্রস্তুতি | Grow With Owl',
    template: '%s | OwlPrep (Grow With Owl)',
  },
  description:
    'বিসিএস ও ব্যাংক পরীক্ষার প্রস্তুতি — বিগত বছরের যাচাই করা প্রশ্ন, ছোট ছোট রিভিশন কার্ড আর Owl AI-কে জিজ্ঞেস করুন।',
  keywords: [
    'OwlPrep',
    'Grow With Owl',
    'Joy Chandra Uday',
    'BCS Preparation',
    'Bank Job Preparation',
    'বিসিএস প্রস্তুতি',
    'ব্যাংক জব প্রস্তুতি',
    'রিভিশন কার্ড',
    'ভুলের খাতা',
    'প্রশ্নব্যাংক',
    'Owl AI-কে জিজ্ঞেস করুন',
    'G2G Digital',
  ],
  authors: [{ name: 'Joy Chandra Uday', url: 'https://joychandrauday-nexus.vercel.app/' }],
  creator: 'Joy Chandra Uday',
  publisher: 'Grow With Owl',
  alternates: {
    canonical: 'https://growwithowl.com',
    languages: {
      'bn-BD': 'https://growwithowl.com',
      bn: 'https://growwithowl.com',
    },
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GSC_VERIFICATION || undefined,
    other: {
      ...(process.env.NEXT_PUBLIC_BING_VERIFICATION
        ? { 'msvalidate.01': process.env.NEXT_PUBLIC_BING_VERIFICATION }
        : {}),
      ...(process.env.NEXT_PUBLIC_FACEBOOK_DOMAIN_VERIFICATION
        ? { 'facebook-domain-verification': process.env.NEXT_PUBLIC_FACEBOOK_DOMAIN_VERIFICATION }
        : {}),
    },
  },
  manifest: '/manifest.json',
  openGraph: {
    title: 'OwlPrep — বিসিএস ও ব্যাংক চাকরি প্রস্তুতি | Grow With Owl',
    description:
      'ছোট ছোট রিভিশন আর বিগত বছরের যাচাই করা প্রশ্নব্যাংক — Owl AI-কে জিজ্ঞেস করুন।',
    url: 'https://growwithowl.com',
    siteName: 'OwlPrep by Grow With Owl',
    locale: 'bn_BD',
    type: 'website',
    images: [
      {
        url: 'https://growwithowl.com/og-image.png',
        width: 1200,
        height: 630,
        alt: 'OwlPrep — বিসিএস ও ব্যাংক প্রস্তুতি (Grow With Owl)',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'OwlPrep — বিসিএস ও ব্যাংক প্রস্তুতি (Grow With Owl)',
    description: 'বিসিএস ও ব্যাংক পরীক্ষার প্রস্তুতি — যাচাই করা বিগত প্রশ্ন আর ছোট রিভিশন কার্ড।',
    creator: '@joychandrauday',
    site: '@growwithowl',
    images: ['https://growwithowl.com/og-image.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': 'https://growwithowl.com/#website',
      url: 'https://growwithowl.com',
      name: 'OwlPrep',
      description: 'Competitive Exam Preparation & Spaced Repetition Platform',
      publisher: {
        '@id': 'https://growwithowl.com/#organization',
      },
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: 'https://growwithowl.com/question-bank?q={search_term_string}',
        },
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@type': ['Organization', 'EducationalOrganization'],
      '@id': 'https://growwithowl.com/#organization',
      name: 'OwlPrep',
      alternateName: 'Grow With Owl',
      url: 'https://growwithowl.com',
      logo: 'https://growwithowl.com/iconflat.png',
      sameAs: [
        'https://www.facebook.com/owlprep.bd',
        'https://github.com/joychandrauday',
      ],
      founder: {
        '@type': 'Person',
        name: 'Joy Chandra Uday',
        url: 'https://joychandrauday-nexus.vercel.app/',
        sameAs: [
          'https://github.com/joychandrauday',
          'https://www.linkedin.com/in/joychandraudayy/',
          'https://twitter.com/joychandrauday',
          'https://g2gdigital.com',
        ],
      },
    },
    {
      '@type': 'Person',
      '@id': 'https://growwithowl.com/#founder',
      name: 'Joy Chandra Uday',
      jobTitle: 'Software Engineer & Co-Founder, G2G Digital',
      worksFor: {
        '@type': 'Organization',
        name: 'G2G Digital',
        url: 'https://g2gdigital.com',
      },
      url: 'https://joychandrauday-nexus.vercel.app/',
      sameAs: [
        'https://github.com/joychandrauday',
        'https://www.linkedin.com/in/joychandraudayy/',
      ],
    },
  ],
};

export const viewport = {
  themeColor: '#0F766E',
  width: 'device-width',
  initialScale: 1,
};

export const hindSiliguri = Hind_Siliguri({
  subsets: ['bengali', 'latin'],
  // Only 400 + 700 preloaded: cuts font preload requests in half (4 files vs 8)
  // so fonts do not starve critical CSS/JS on 4G mobile.
  weight: ['400', '700'],
  variable: '--font-hind-siliguri',
  display: 'swap',
});

export default function RootLayout({ children }: { children: ReactNode }) {
  const gaMeasurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || 'G-TDQG9VCCMB';
  const metaPixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID || '';

  return (
    <html lang="bn" className={hindSiliguri.variable} suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body
        className="bg-white text-ink min-h-screen flex flex-col font-sans"
        suppressHydrationWarning
      >
        <DeferredAnalyticsScripts
          gaMeasurementId={gaMeasurementId}
          metaPixelId={metaPixelId}
        />
        <Providers>
          <Suspense fallback={null}>
            <Ga4PageViewTracker />
          </Suspense>
          <AuthAnalyticsTracker />
          <Navbar />
          <main className="flex-1 pb-20 md:pb-6">{children}</main>
          <DeferredAIChatBot />
          <DeferredSmartAuthPrompt />
          <DeferredIslands />
          <BottomNav />
          <DeferredToaster />
        </Providers>
      </body>
    </html>
  );
}

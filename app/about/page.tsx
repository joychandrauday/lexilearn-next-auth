import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Button, Tag } from 'antd';
import {
  Code2,
  ExternalLink,
  Globe,
  ShieldCheck,
  Zap,
  Brain,
  Target,
  ArrowRight,
  BookOpen,
} from 'lucide-react';
import { GithubOutlined, LinkedinOutlined, PlayCircleFilled } from '@ant-design/icons';
import { siteConfig } from '../../lib/config/site';
import JsonLd from '../../components/seo/JsonLd';
import { buildBreadcrumbSchema } from '../../lib/seo/schema';

export const metadata: Metadata = {
  title: 'আমাদের সম্পর্কে ও প্রতিষ্ঠাতা',
  description:
    'OwlPrep হলো বাংলাদেশি চাকরিপ্রার্থীদের জন্য একটি বৈজ্ঞানিক স্পেসড-রিপিটিশন ও এআই লার্নিং প্ল্যাটফর্ম। আর্কিটেক্ট ও নির্মাতা: Joy Chandra Uday (Co-Founder, G2G Digital).',
  alternates: {
    canonical: 'https://growwithowl.com/about',
    languages: { 'bn-BD': 'https://growwithowl.com/about', bn: 'https://growwithowl.com/about' },
  },
};

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-white font-sans text-ink py-12 px-4 sm:px-6">
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'হোম', url: '/' },
          { name: 'আমাদের সম্পর্কে', url: '/about' },
        ])}
      />
      <div className="max-w-4xl mx-auto space-y-12">
        {/* Header Hero */}
        <div className="text-center space-y-4">
          <div className="inline-flex items-center gap-2 bg-primary-tint text-primary border border-teal-200 text-xs font-black uppercase tracking-wider px-4 py-1 rounded-full">
            <span>আমাদের লক্ষ্য ও দর্শন</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight leading-tight">
            রাতজাগা স্বপ্নবাজদের জন্য{' '}
            <span className="text-primary">
              স্মার্ট প্রস্তুতি ব্যবস্থা
            </span>
          </h1>

          <p className="text-sm sm:text-base text-gray-600 max-w-2xl mx-auto leading-relaxed">
            <strong>{siteConfig.fullName}</strong> হলো একটি আধুনিক এডুকেশনাল প্ল্যাটফর্ম, যা গতানুগতিক ক্লান্তি দূর করে বৈজ্ঞানিক অ্যালগরিদম ও আধুনিক এআই প্রযুক্তির সহায়তায় বাংলাদেশের বিসিএস, ব্যাংক ও সরকারি চাকরি প্রস্তুতিকে সহজ, কার্যকর ও স্মৃতিতে স্থায়ী করে তোলে।
          </p>
        </div>

        {/* The Story & Why OwlPrep */}
        <div className="bg-white rounded-3xl p-6 sm:p-10 border border-gray-200 shadow-xs space-y-6">
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight m-0">
            কেন OwlPrep?
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm">
            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
              <span className="font-bold text-emerald-900 text-sm block">১. রাতজাগা অভ্যাসের সঠিক ব্যবহার</span>
              <p className="text-gray-600 m-0 leading-relaxed">
                প্রতিটি চাকরিপ্রার্থী গভীর রাত পর্যন্ত পড়াশোনা করে। সোশ্যাল মিডিয়ায় অনিচ্ছাকৃত সময় নষ্ট বন্ধ করে ছোট ছোট প্রতিদিনের রিভিশনে সক্রিয় পড়াশোনা করা।
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-2">
              <span className="font-bold text-blue-900 text-sm block">২. বৈজ্ঞানিক স্পেসড রিপিটেশন (SM-2)</span>
              <p className="text-gray-600 m-0 leading-relaxed">
                পড়ার ৩ দিন পর তথ্য ভুলে যাওয়ার নিদারুণ যন্ত্রণা দূর করা। মস্তিষ্কের স্মৃতি ধারণ ক্ষমতার সাথে তাল মিলিয়ে সঠিক সময়ে স্বয়ংক্রিয় রিভিশন।
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2">
              <span className="font-bold text-indigo-900 text-sm block">৩. Owl AI-কে জিজ্ঞেস করুন</span>
              <p className="text-gray-600 m-0 leading-relaxed">
                সংবিধানের অনুচ্ছেদ, ইংরেজির ট্র্যাপ বা গণিত শর্টকাটে খটকা লাগলে মুহূর্তেই টু-দ্য-পয়েন্ট সমাধান বুঝিয়ে দেওয়া।
              </p>
            </div>
          </div>
        </div>

        {/* FOUNDER & ARCHITECT SECTION */}
        <div className="bg-cream rounded-3xl p-8 sm:p-12 border border-line shadow-sm relative overflow-hidden">
          <div className="relative z-10 space-y-6">
            <div className="inline-flex items-center gap-2 bg-primary-tint text-primary border border-teal-200 text-xs font-black uppercase tracking-wider px-3.5 py-1 rounded-full">
              <Code2 className="w-3.5 h-3.5 text-primary" />
              <span>প্রতিষ্ঠাতা ও সিস্টেম আর্কিটেক্ট</span>
            </div>

            <div className="space-y-1">
              <h2 className="text-2xl sm:text-3xl font-black text-ink m-0">
                {siteConfig.creator.name} ({siteConfig.creator.nameBn})
              </h2>
              <p className="text-xs sm:text-sm text-muted font-medium">
                Software Engineer • Co-Founder,{' '}
                <a
                  href={siteConfig.creator.companyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:text-primary-dark font-bold underline underline-offset-4 inline-flex items-center gap-1"
                >
                  {siteConfig.creator.company} <ExternalLink className="w-3 h-3" />
                </a>
              </p>
            </div>

            <p className="text-xs sm:text-sm text-muted leading-relaxed font-normal">
              জয় চন্দ্র উদয় একজন সফটওয়্যার ইঞ্জিনিয়ার। তিনি <strong>G2G Digital</strong>-এর কো-ফাউন্ডার। মুখস্থবিদ্যার বদলে বিগত বছরের প্রশ্ন দিয়ে প্র্যাকটিস করানোই <strong>{siteConfig.fullName}</strong> বানানোর কারণ।
            </p>

            {/* Do-follow Backlinks Card */}
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <a
                href={siteConfig.creator.portfolioUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white font-bold text-xs shadow-sm transition-all"
              >
                <Globe className="w-4 h-4" />
                <span>পোর্টফোলিও (Nexus Portfolio)</span>
              </a>

              <a
                href={siteConfig.creator.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:border-primary text-ink border border-line font-bold text-xs transition-all"
              >
                <GithubOutlined className="text-sm" />
                <span>GitHub (@joychandrauday)</span>
              </a>

              <a
                href={siteConfig.creator.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:border-primary text-ink border border-line font-bold text-xs transition-all"
              >
                <LinkedinOutlined className="text-sm text-primary" />
                <span>LinkedIn Profile</span>
              </a>

              <a
                href={siteConfig.creator.companyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:border-accent text-ink border border-line font-bold text-xs transition-all"
              >
                <span>G2G Digital Website</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>

        {/* E-E-A-T Policy Links */}
        <section className="bg-[#FFF9EE] rounded-2xl border border-[#C5A880]/50 p-5 sm:p-6 space-y-2">
          <h2 className="text-base font-black text-[#1A2E2A] m-0">সম্পাদকীয় স্বচ্ছতা ও নীতিমালা</h2>
          <p className="text-xs sm:text-sm text-[#1A2E2A]/75 m-0">
            আমাদের প্রশ্ন যাচাই, তথ্যের সূত্র এবং ভুল সংশোধন প্রক্রিয়া সম্পর্কে বিস্তারিত জানুন:
          </p>
          <div className="flex flex-wrap gap-4 pt-1 text-xs sm:text-sm font-bold">
            <Link href="/methodology" className="text-[#0B5A54] hover:underline">
              প্রশ্ন যাচাই ও প্রস্তুতি পদ্ধতি →
            </Link>
            <Link href="/source-policy" className="text-[#0B5A54] hover:underline">
              তথ্যের সূত্র নীতিমালা →
            </Link>
            <Link href="/correction-policy" className="text-[#0B5A54] hover:underline">
              ভুল সংশোধন নীতিমালা →
            </Link>
          </div>
        </section>

        {/* CTA */}
        <div className="text-center pt-4">
          <Link href="/feed">
            <Button
              type="primary"
              size="large"
              icon={<PlayCircleFilled />}
              className="font-black rounded-2xl h-14 px-8 text-sm sm:text-base border-0 shadow-sm"
            >
              প্রস্তুতি ফিড শুরু করুন
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

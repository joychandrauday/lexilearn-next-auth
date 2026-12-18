'use client';

import Link from 'next/link';
import Image from 'next/image';
import { signOut } from 'next-auth/react';
import { Drawer, Button, Avatar } from 'antd';
import {
  CloseOutlined,
  FireOutlined,
  ThunderboltFilled,
  ThunderboltOutlined,
  BookOutlined,
  UserOutlined,
  LogoutOutlined,
  ReadOutlined,
  CheckCircleFilled,
  CalendarOutlined,
  HomeOutlined,
  BankOutlined,
  CalculatorOutlined,
  TrophyOutlined,
  GlobalOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import { siteConfig } from '../../lib/config/site';
import type { SessionUserInfo } from './UserMenu';

/**
 * Mobile sidebar drawer (antd), code-split out of Navbar and loaded on
 * first hamburger interaction. Markup identical to the previous inline
 * Drawer in Navbar.tsx.
 */

interface Props {
  open: boolean;
  onClose: () => void;
  pathname: string | null;
  user: SessionUserInfo | null;
}

export default function MobileDrawer({ open, onClose, pathname, user }: Props) {
  const drawerSections = [
    {
      title: 'প্রধান মেনু',
      links: [
        { key: 'dashboard', label: 'ড্যাশবোর্ড', href: '/dashboard', icon: <HomeOutlined /> },
        { key: 'daily-capsule', label: 'দৈনিক ক্যাপসুল', href: '/daily-capsule', icon: <ThunderboltOutlined /> },
        { key: 'today', label: 'আজকের দিন', href: '/today', icon: <CalendarOutlined className="text-teal-600" /> },
        { key: 'prepare', label: 'এক জায়গায় সব পরীক্ষার প্রস্তুতি', href: '/prepare', icon: <BookOutlined className="text-[#0F766E]" /> },
        { key: 'bcs-written', label: 'বিসিএস লিখিত প্রস্তুতি', href: '/prepare/bcs/written', icon: <BookOutlined className="text-indigo-600" /> },
        { key: 'bank-written', label: 'ব্যাংক লিখিত প্রস্তুতি', href: '/prepare/bank/written', icon: <BankOutlined className="text-emerald-600" /> },
      ],
    },
    {
      title: 'বিষয়ভিত্তিক প্রস্তুতি',
      links: [
        { key: 'bank-ad-routine', label: 'BB AD ৬০ দিনের রুটিন (২৪০ ব্লক)', href: '/bank-ad-60/routine', icon: <CalendarOutlined className="text-emerald-600" /> },
        { key: 'bank-ad-60', label: 'BB AD মিশন ট্র্যাকার', href: '/bank-ad-60', icon: <CalendarOutlined className="text-teal-600" /> },
        { key: 'focus-writing', label: 'ব্যাংক ফোকাস রাইটিং', href: '/focus-writing', icon: <BankOutlined /> },
        { key: 'math', label: 'গণিত প্রস্তুতি', href: '/math', icon: <CalculatorOutlined /> },
        { key: 'translation', label: 'অনুবাদ স্টুডিও', href: '/translation', icon: <ReadOutlined /> },
        { key: 'hf-333', label: 'ব্যারন ৩৩৩ ভোকাবুলারি', href: '/high-frequency-333', icon: <FireOutlined /> },
        { key: 'words', label: 'ভোকাবুলারি হাব', href: '/words', icon: <BookOutlined /> },
        { key: 'bangla-shobdo', label: 'বাংলা শব্দ উৎস', href: '/bangla/shobdo', icon: <GlobalOutlined /> },
        { key: 'baghdhara', label: 'বাংলা বাগধারা', href: '/bangla/baghdhara', icon: <BookOutlined /> },
      ],
    },
    {
      title: 'অনুশীলন ও টেস্ট',
      links: [
        { key: 'battle', label: '১‑vs‑১ কুইজ ডুয়েল', href: '/battle', icon: <ThunderboltFilled /> },
        { key: 'quiz', label: 'মডেল টেস্ট', href: '/quiz', icon: <TrophyOutlined /> },
        { key: 'mock-test', label: '৫০ প্রশ্নের প্র্যাকটিস মক', href: '/mock-test', icon: <TrophyOutlined /> },
        { key: 'flashcards', label: 'রিভিশন ফ্ল্যাশকার্ড', href: '/flashcards', icon: <FireOutlined /> },
        { key: 'cloze', label: 'ক্লজ টেস্ট', href: '/cloze', icon: <ReadOutlined /> },
        { key: 'spelling', label: 'বানান শুদ্ধিকরণ', href: '/spelling', icon: <CheckCircleFilled /> },
        { key: 'question-bank', label: 'স্মার্ট প্রশ্নব্যাংক', href: '/question-bank', icon: <BookOutlined /> },
        { key: 'daily-10', label: 'আজকের ১০', href: '/daily-10', icon: <TrophyOutlined className="text-amber-600" /> },
        { key: 'packs', label: 'রিপিট রাডার প্যাক', href: '/packs', icon: <FireOutlined className="text-orange-500" /> },
        { key: 'campaign', label: 'সার্ভাইভার ক্যাম্পেইন', href: '/campaign', icon: <ThunderboltFilled className="text-rose-500" /> },
      ],
    },
    {
      title: 'স্টাডি টুলস ও রিসোর্স',
      links: [
        { key: 'pomodoro', label: 'পোমোডোরো ফোকাস টাইমার', href: '/pomodoro', icon: <ClockCircleOutlined className="text-rose-500" /> },
        { key: 'planner', label: 'স্টাডি প্ল্যানার', href: '/planner', icon: <CalendarOutlined /> },
        { key: 'notebook', label: 'প্রস্তুতি নোটবুক', href: '/notebook', icon: <BookOutlined /> },
        { key: 'news-archive', label: 'পত্রিকা আর্কাইভ', href: '/news-archive', icon: <ReadOutlined /> },
        { key: 'feed', label: 'প্রস্তুতি ফিড', href: '/feed', icon: <ThunderboltFilled /> },
        { key: 'mistakes', label: 'ভুলের খাতা', href: '/mistakes', icon: <ReadOutlined /> },
        { key: 'panic-sheet', label: 'পরীক্ষার রিভিশন শিট', href: '/panic-sheet', icon: <ThunderboltOutlined /> },
        { key: 'about', label: 'আমাদের সম্পর্কে', href: '/about', icon: <BookOutlined /> },
      ],
    },
  ];

  return (
    <Drawer
      title={
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 relative flex items-center justify-center rounded-lg overflow-hidden bg-slate-100 p-0.5">
            <Image
              src="/iconflat.png"
              alt="OwlPrep Logo"
              width={32}
              height={32}
              className="object-contain w-full h-full"
            />
          </div>
          <span className="text-lg font-black text-gray-900">{siteConfig.name}</span>
        </div>
      }
      placement="left"
      onClose={onClose}
      open={open}
      width={300}
      closeIcon={<CloseOutlined className="text-gray-700" />}
    >
      <div className="flex flex-col h-full justify-between pb-4">
        <div className="overflow-y-auto flex-1 pr-1 space-y-4 mt-1">
          {drawerSections.map((sec) => (
            <div key={sec.title}>
              <div className="px-3 pb-1 text-[10px] font-black uppercase tracking-wider text-gray-400">
                {sec.title}
              </div>
              <nav className="flex flex-col gap-1">
                {sec.links.map((item) => {
                  const isActive =
                    item.href === '/'
                      ? pathname === '/'
                      : pathname === item.href || pathname?.startsWith(item.href + '/');

                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      onClick={onClose}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                        isActive
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      <span className={isActive ? 'text-white' : 'text-gray-500'}>{item.icon}</span>
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>

        <div className="border-t border-gray-100 pt-4 mt-2">
          {user ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 px-2">
                {user.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.image}
                    alt="ব্যবহারকারীর প্রোফাইল ছবি"
                    className="w-9 h-9 rounded-full"
                  />
                ) : (
                  <Avatar icon={<UserOutlined />} className="bg-emerald-600" />
                )}
                <div className="truncate">
                  <p className="font-bold text-xs text-gray-900 m-0 truncate">
                    {user.name}
                  </p>
                  <p className="text-[11px] text-gray-500 m-0 truncate font-mono">{user.email}</p>
                </div>
              </div>
              <Link href="/profile" onClick={onClose} className="block">
                <Button
                  block
                  icon={<UserOutlined />}
                  className="rounded-xl font-bold text-xs"
                >
                  আমার প্রোফাইল
                </Button>
              </Link>
              <Button
                danger
                block
                icon={<LogoutOutlined />}
                onClick={() => signOut()}
                className="rounded-xl font-bold text-xs"
              >
                সাইন আউট
              </Button>
            </div>
          ) : (
            <Link href="/login" onClick={onClose} className="block">
              <Button
                type="primary"
                block
                icon={<UserOutlined />}
                className="bg-emerald-600 rounded-xl font-bold h-10 text-xs"
              >
                লগইন / রেজিস্ট্রেশন
              </Button>
            </Link>
          )}
        </div>
      </div>
    </Drawer>
  );
}

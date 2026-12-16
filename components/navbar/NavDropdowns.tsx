'use client';

import Link from 'next/link';
import { Dropdown, MenuProps } from 'antd';
import {
  BookOutlined,
  CalendarOutlined,
  BankOutlined,
  CalculatorOutlined,
  ReadOutlined,
  FireOutlined,
  GlobalOutlined,
  ThunderboltFilled,
  ThunderboltOutlined,
  TrophyOutlined,
  CheckCircleFilled,
  ClockCircleOutlined,
  DownOutlined,
  AppstoreOutlined,
} from '@ant-design/icons';

/**
 * Desktop nav dropdowns (antd Dropdown + menu data), code-split out of the
 * Navbar shell and loaded on first hover/focus/touch (see Navbar.tsx).
 * Trigger buttons render identical markup to the shell fallbacks.
 */

const prepDropdownItems: MenuProps['items'] = [
  {
    key: 'prepare',
    icon: <BookOutlined className="text-[#0F766E] text-sm" />,
    label: (
      <Link href="/prepare" className="font-semibold text-gray-700 text-xs py-1 block">
        এক জায়গায় সব পরীক্ষার প্রস্তুতি
      </Link>
    ),
  },
  {
    key: 'today',
    icon: <CalendarOutlined className="text-teal-600 text-sm" />,
    label: (
      <Link href="/today" className="font-semibold text-gray-700 text-xs py-1 block">
        আজকের দিন
      </Link>
    ),
  },
  {
    key: 'bcs-written',
    icon: <BookOutlined className="text-indigo-600 text-sm" />,
    label: (
      <Link href="/prepare/bcs/written" className="font-semibold text-gray-700 text-xs py-1 block">
        বিসিএস লিখিত প্রস্তুতি
      </Link>
    ),
  },
  {
    key: 'bank-written',
    icon: <BankOutlined className="text-emerald-600 text-sm" />,
    label: (
      <Link href="/prepare/bank/written" className="font-semibold text-gray-700 text-xs py-1 block">
        ব্যাংক লিখিত প্রস্তুতি
      </Link>
    ),
  },
  {
    key: 'bank-ad-routine',
    icon: <CalendarOutlined className="text-emerald-600 text-sm" />,
    label: (
      <Link href="/bank-ad-60/routine" className="font-semibold text-gray-700 text-xs py-1 flex items-center justify-between gap-2">
        <span>BB AD ৬০ দিনের রুটিন</span>
        <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded-full">২৪০ ব্লক</span>
      </Link>
    ),
  },
  {
    key: 'bank-ad-60',
    icon: <CalendarOutlined className="text-teal-600 text-sm" />,
    label: (
      <Link href="/bank-ad-60" className="font-semibold text-gray-700 text-xs py-1 flex items-center justify-between gap-2">
        <span>BB AD মিশন ট্র্যাকার</span>
      </Link>
    ),
  },
  {
    key: 'focus-writing',
    icon: <BankOutlined className="text-emerald-600 text-sm" />,
    label: (
      <Link href="/focus-writing" className="font-semibold text-gray-700 text-xs py-1 block">
        ব্যাংক ফোকাস রাইটিং
      </Link>
    ),
  },
  {
    key: 'math',
    icon: <CalculatorOutlined className="text-blue-600 text-sm" />,
    label: (
      <Link href="/math" className="font-semibold text-gray-700 text-xs py-1 block">
        গণিত প্রস্তুতি
      </Link>
    ),
  },
  {
    key: 'translation',
    icon: <ReadOutlined className="text-indigo-600 text-sm" />,
    label: (
      <Link href="/translation" className="font-semibold text-gray-700 text-xs py-1 block">
        অনুবাদ স্টুডিও
      </Link>
    ),
  },
  {
    key: 'hf-333',
    icon: <FireOutlined className="text-amber-500 text-sm" />,
    label: (
      <Link href="/high-frequency-333" className="font-semibold text-gray-700 text-xs py-1 block">
        ব্যারন ৩৩৩ ভোকাবুলারি
      </Link>
    ),
  },
  {
    key: 'words',
    icon: <BookOutlined className="text-teal-600 text-sm" />,
    label: (
      <Link href="/words" className="font-semibold text-gray-700 text-xs py-1 block">
        ভোকাবুলারি হাব
      </Link>
    ),
  },
  {
    key: 'english-idioms',
    icon: <BookOutlined className="text-blue-600 text-sm" />,
    label: (
      <Link href="/english/idioms" className="font-semibold text-gray-700 text-xs py-1 block">
        ইংরেজি ইডিয়াম ও ফ্রেজ
      </Link>
    ),
  },
  {
    key: 'baghdhara',
    icon: <BookOutlined className="text-rose-500 text-sm" />,
    label: (
      <Link href="/bangla/baghdhara" className="font-semibold text-gray-700 text-xs py-1 block">
        বাংলা বাগধারা
      </Link>
    ),
  },
  {
    key: 'bangla-shobdo',
    icon: <GlobalOutlined className="text-cyan-600 text-sm" />,
    label: (
      <Link href="/bangla/shobdo" className="font-semibold text-gray-700 text-xs py-1 block">
        বাংলা শব্দ উৎস
      </Link>
    ),
  },
];

const practiceDropdownItems: MenuProps['items'] = [
  {
    key: 'battle',
    icon: <ThunderboltFilled className="text-amber-500 text-sm" />,
    label: (
      <Link href="/battle" className="font-semibold text-gray-700 text-xs py-1 block">
        ১‑vs‑১ কুইজ ডুয়েল
      </Link>
    ),
  },
  {
    key: 'quiz',
    icon: <TrophyOutlined className="text-emerald-600 text-sm" />,
    label: (
      <Link href="/quiz" className="font-semibold text-gray-700 text-xs py-1 block">
        মডেল টেস্ট
      </Link>
    ),
  },
  {
    key: 'mock-test',
    icon: <TrophyOutlined className="text-emerald-600 text-sm" />,
    label: (
      <Link href="/mock-test" className="font-semibold text-gray-700 text-xs py-1 block">
        ৫০ প্রশ্নের প্র্যাকটিস মক
      </Link>
    ),
  },
  {
    key: 'flashcards',
    icon: <FireOutlined className="text-purple-600 text-sm" />,
    label: (
      <Link href="/flashcards" className="font-semibold text-gray-700 text-xs py-1 block">
        রিভিশন ফ্ল্যাশকার্ড
      </Link>
    ),
  },
  {
    key: 'cloze',
    icon: <ReadOutlined className="text-cyan-600 text-sm" />,
    label: (
      <Link href="/cloze" className="font-semibold text-gray-700 text-xs py-1 block">
        ক্লজ টেস্ট
      </Link>
    ),
  },
  {
    key: 'spelling',
    icon: <CheckCircleFilled className="text-emerald-500 text-sm" />,
    label: (
      <Link href="/spelling" className="font-semibold text-gray-700 text-xs py-1 block">
        বানান শুদ্ধিকরণ
      </Link>
    ),
  },
  {
    key: 'question-bank',
    icon: <BookOutlined className="text-blue-500 text-sm" />,
    label: (
      <Link href="/question-bank" className="font-semibold text-gray-700 text-xs py-1 block">
        স্মার্ট প্রশ্নব্যাংক
      </Link>
    ),
  },
  {
    key: 'daily-10',
    icon: <TrophyOutlined className="text-amber-600 text-sm" />,
    label: (
      <Link href="/daily-10" className="font-semibold text-gray-700 text-xs py-1 block">
        আজকের ১০
      </Link>
    ),
  },
  {
    key: 'packs',
    icon: <FireOutlined className="text-orange-500 text-sm" />,
    label: (
      <Link href="/packs" className="font-semibold text-gray-700 text-xs py-1 block">
        রিপিট রাডার প্যাক
      </Link>
    ),
  },
  {
    key: 'campaign',
    icon: <ThunderboltFilled className="text-rose-500 text-sm" />,
    label: (
      <Link href="/campaign" className="font-semibold text-gray-700 text-xs py-1 block">
        সার্ভাইভার ক্যাম্পেইন
      </Link>
    ),
  },
];

const resourceDropdownItems: MenuProps['items'] = [
  {
    key: 'pomodoro',
    icon: <ClockCircleOutlined className="text-rose-500 text-sm" />,
    label: (
      <Link href="/pomodoro" className="font-semibold text-gray-700 text-xs py-1 block">
        পোমোডোরো ফোকাস টাইমার
      </Link>
    ),
  },
  {
    key: 'planner',
    icon: <CalendarOutlined className="text-emerald-600 text-sm" />,
    label: (
      <Link href="/planner" className="font-semibold text-gray-700 text-xs py-1 block">
        দৈনিক পড়ার রুটিন ও প্ল্যানার
      </Link>
    ),
  },
  {
    key: 'notebook',
    icon: <BookOutlined className="text-amber-600 text-sm" />,
    label: (
      <Link href="/notebook" className="font-semibold text-gray-700 text-xs py-1 block">
        প্রস্তুতি নোটবুক
      </Link>
    ),
  },
  {
    key: 'news-archive',
    icon: <ReadOutlined className="text-blue-600 text-sm" />,
    label: (
      <Link href="/news-archive" className="font-semibold text-gray-700 text-xs py-1 block">
        পত্রিকা আর্কাইভ
      </Link>
    ),
  },
  {
    key: 'feed',
    icon: <ThunderboltFilled className="text-violet-600 text-sm" />,
    label: (
      <Link href="/feed" className="font-semibold text-gray-700 text-xs py-1 block">
        প্রস্তুতি ফিড
      </Link>
    ),
  },
  {
    key: 'mistakes',
    icon: <ReadOutlined className="text-rose-500 text-sm" />,
    label: (
      <Link href="/mistakes" className="font-semibold text-gray-700 text-xs py-1 block">
        ভুলের খাতা (Mistake Vault)
      </Link>
    ),
  },
  {
    key: 'panic-sheet',
    icon: <ThunderboltOutlined className="text-orange-500 text-sm" />,
    label: (
      <Link href="/panic-sheet" className="font-semibold text-gray-700 text-xs py-1 block">
        পরীক্ষার রিভিশন শিট
      </Link>
    ),
  },
  {
    key: 'circulars',
    icon: <CalendarOutlined className="text-rose-500 text-sm" />,
    label: (
      <Link href="/circulars" className="font-semibold text-gray-700 text-xs py-1 block">
        সার্কুলার ও শেষ তারিখ
      </Link>
    ),
  },
  { type: 'divider' },
  {
    key: 'about',
    icon: <BookOutlined className="text-gray-500 text-sm" />,
    label: (
      <Link href="/about" className="font-semibold text-gray-700 text-xs py-1 block">
        আমাদের সম্পর্কে
      </Link>
    ),
  },
];

interface DropdownProps {
  buttonClassName: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function PrepDropdown({ buttonClassName, open, onOpenChange }: DropdownProps) {
  return (
    <Dropdown menu={{ items: prepDropdownItems }} placement="bottom" trigger={['hover', 'click']} open={open} onOpenChange={onOpenChange} getPopupContainer={(triggerNode) => triggerNode.parentElement ?? document.body} overlayStyle={{ zIndex: 1100 }}>
      <button type="button" className={buttonClassName}>
        <BookOutlined />
        <span>প্রস্তুতি</span>
        <DownOutlined className="text-[9px] opacity-60" />
      </button>
    </Dropdown>
  );
}

export function PracticeDropdown({ buttonClassName, open, onOpenChange }: DropdownProps) {
  return (
    <Dropdown menu={{ items: practiceDropdownItems }} placement="bottom" trigger={['hover', 'click']} open={open} onOpenChange={onOpenChange} getPopupContainer={(triggerNode) => triggerNode.parentElement ?? document.body} overlayStyle={{ zIndex: 1100 }}>
      <button type="button" className={buttonClassName}>
        <TrophyOutlined />
        <span>অনুশীলন</span>
        <DownOutlined className="text-[9px] opacity-60" />
      </button>
    </Dropdown>
  );
}

export function ResourceDropdown({ buttonClassName, open, onOpenChange }: DropdownProps) {
  return (
    <Dropdown menu={{ items: resourceDropdownItems }} placement="bottom" trigger={['hover', 'click']} open={open} onOpenChange={onOpenChange} getPopupContainer={(triggerNode) => triggerNode.parentElement ?? document.body} overlayStyle={{ zIndex: 1100 }}>
      <button type="button" className={buttonClassName}>
        <AppstoreOutlined />
        <span>রিসোর্স</span>
        <DownOutlined className="text-[9px] opacity-60" />
      </button>
    </Dropdown>
  );
}

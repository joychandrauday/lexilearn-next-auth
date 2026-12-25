/**
 * Shared public navigation config (desktop mega menus + mobile drawers).
 * Keep labels/hrefs here so every surface stays in sync.
 */
export type NavIconKey =
  | 'award'
  | 'landmark'
  | 'building'
  | 'graduation'
  | 'book-check'
  | 'briefcase'
  | 'target'
  | 'calendar-clock'
  | 'pen-tool'
  | 'file-edit'
  | 'notebook'
  | 'lightbulb'
  | 'book-a'
  | 'quote'
  | 'languages'
  | 'library'
  | 'book-marked'
  | 'flame'
  | 'newspaper'
  | 'rss'
  | 'pill'
  | 'arrow-lr'
  | 'bookmark-check'
  | 'zap'
  | 'plus-circle'
  | 'database'
  | 'scroll-text'
  | 'clipboard-check'
  | 'timer'
  | 'layers'
  | 'puzzle'
  | 'spell-check'
  | 'radar'
  | 'flag'
  | 'calculator'
  | 'swords'
  | 'clock'
  | 'calendar-check';

export interface MenuLink {
  key: string;
  label: string;
  href: string;
  description?: string;
  icon?: NavIconKey;
  badge?: string;
}

export interface MenuSection {
  title: string;
  links: MenuLink[];
}

export interface MenuFeatured {
  title: string;
  subtitle: string;
  href: string;
  cta: string;
  badge?: string;
}

export interface MenuGroup {
  key: 'prepare' | 'read' | 'practice';
  label: string;
  tagline?: string;
  featured?: MenuFeatured;
  sections: MenuSection[];
}

export const MENU_GROUPS: MenuGroup[] = [
  {
    key: 'prepare',
    label: 'প্রস্তুতি',
    tagline: 'লক্ষ্যভিত্তিক পরীক্ষা গাইড, রুটিন ও লিখিত প্রস্তুতি',
    featured: {
      title: 'BB AD ৬০ দিনের মিশন',
      subtitle: 'প্রতিদিনের রুটিন, মক টেস্ট ও ভুল বিশ্লেষণ একসাথে',
      href: '/bank-ad-60',
      cta: 'মিশন শুরু করুন',
      badge: 'জনপ্রিয়',
    },
    sections: [
      {
        title: 'পরীক্ষা অনুযায়ী',
        links: [
          { key: 'bcs', label: 'বিসিএস', href: '/prepare/bcs', description: 'প্রিলি ও ক্যাডার গাইডলাইন', icon: 'award' },
          { key: 'bank-bb-ad', label: 'ব্যাংক-বিবি এডি', href: '/prepare/bb-ad', description: 'বাংলাদেশ ব্যাংক স্পেশাল', icon: 'landmark' },
          { key: 'combined-bank', label: 'কম্বাইন্ড ব্যাংক', href: '/prepare/combined-bank', description: 'সমন্বিত ব্যাংক নিয়োগ প্রস্তুতি', icon: 'building' },
          { key: 'ntrca', label: 'এনটিআরসিএ', href: '/prepare/ntrca', description: 'শিক্ষক নিবন্ধন সিলেবাস', icon: 'graduation' },
          { key: 'primary', label: 'প্রাইমারি', href: '/prepare/primary', description: 'সহকারী শিক্ষক নিয়োগ', icon: 'book-check' },
          { key: 'govt', label: 'সরকারি চাকরি', href: '/prepare/govt', description: 'মন্ত্রণালয় ও অধিদপ্তর', icon: 'briefcase' },
        ],
      },
      {
        title: 'রুটিন ও লিখিত',
        links: [
          { key: 'bank-ad-60', label: 'BB AD মিশন ট্র্যাকার', href: '/bank-ad-60', description: '৬০ দিনের প্রগ্রেস ট্র্যাকার', icon: 'target' },
          { key: 'bank-ad-routine', label: 'BB AD ৬০ দিনের রুটিন', href: '/bank-ad-60/routine', description: 'সাপ্তাহিক ও দৈনিক স্টাডি প্ল্যান', icon: 'calendar-clock' },
          { key: 'bcs-written', label: 'বিসিএস লিখিত', href: '/prepare/bcs/written', description: 'রচনা, অনুবাদ ও বিশ্লেষণ', icon: 'pen-tool' },
          { key: 'bank-written', label: 'ব্যাংক লিখিত', href: '/prepare/bank/written', description: 'ম্যাথ ও ফোকাস রাইটিং', icon: 'file-edit' },
          { key: 'focus-writing', label: 'ব্যাংক ফোকাস রাইটিং', href: '/focus-writing', description: 'ডেটা ও মডেল প্রবন্ধ', icon: 'notebook' },
          { key: 'weekly-written', label: 'সাপ্তাহিক লিখিত অনুশীলন', href: '/focus-writing/weekly', description: 'টাইমার, মডেল উত্তর ও রুব্রিক', icon: 'pen-tool' },
        ],
      },
    ],
  },
  {
    key: 'read',
    label: 'পড়া',
    tagline: 'ভোকাবুলারি, কনসেপ্ট, বাংলা ও দৈনিক কারেন্ট অ্যাফেয়ার্স',
    featured: {
      title: 'কনসেপ্ট ল্যাব ও ভোকাব',
      subtitle: 'মূল ধারণা বুঝে শব্দভাণ্ডার ও বাগধারা আয়ত্ত করুন',
      href: '/concept-lab',
      cta: 'পড়া শুরু করুন',
    },
    sections: [
      {
        title: 'পড়া ও ভোকাবুলারি',
        links: [
          { key: 'topic-notes', label: 'টপিক নোট', href: '/prepare', description: 'বিষয়ভিত্তিক শর্ট নোটস', icon: 'notebook' },
          { key: 'concept-lab', label: 'কনসেপ্ট ল্যাব', href: '/concept-lab', description: 'ভিজ্যুয়াল কনসেপ্ট কার্ড', icon: 'lightbulb' },
          { key: 'words', label: 'ভোকাবুলারি হাব', href: '/words', description: 'হাই-ইয়েল্ড ইংলিশ ওয়ার্ডস', icon: 'book-a' },
          { key: 'baghdhara', label: 'বাংলা বাগধারা', href: '/bangla/baghdhara', description: 'অর্থ ও প্রয়োগসহ তালিকা', icon: 'quote' },
          { key: 'english-idioms', label: 'English Idioms', href: '/english/idioms', description: 'ব্যাংক ও বিসিএস ইডিয়মস', icon: 'languages' },
          { key: 'bangla-shobdo', label: 'বাংলা শব্দ উৎস', href: '/bangla/shobdo', description: 'তৎসম, তদ্ভব ও দেশি শব্দ', icon: 'library' },
          { key: 'bangla-hub', label: 'বাংলা হাব', href: '/bangla', description: 'ব্যাকরণ ও সাহিত্য একসাথে', icon: 'book-marked' },
          { key: 'hf-333', label: 'ব্যারন ৩৩৩', href: '/high-frequency-333', description: 'সেরা ৩৩৩টি রিপিটেড শব্দ', icon: 'flame' },
        ],
      },
      {
        title: 'নিউজ ও টুলস',
        links: [
          { key: 'news-archive', label: 'নিউজ আর্কাইভ', href: '/news-archive', description: 'তারিখ অনুযায়ী সাম্প্রতিক', icon: 'newspaper' },
          { key: 'editorial-quiz', label: 'সম্পাদকীয় কুইজ', href: '/editorial-quiz', description: 'দৈনিক ৫টি সংখ্যাভিত্তিক প্রশ্ন', icon: 'newspaper' },
          { key: 'feed', label: 'প্রস্তুতি ফিড', href: '/feed', description: 'কমিউনিটি পোস্ট ও নোট', icon: 'rss' },
          { key: 'daily-capsule', label: 'দৈনিক ক্যাপসুল', href: '/daily-capsule', description: '৫ মিনিটের ডেইলি ডাইজেস্ট', icon: 'pill' },
          { key: 'translation', label: 'অনুবাদ স্টুডিও', href: '/translation', description: 'ব্যাংক প্যাসেজ ট্রান্সলেশন', icon: 'arrow-lr' },
          { key: 'my-words', label: 'আমার শব্দ', href: '/my-words', description: 'সংরক্ষিত নিজস্ব শব্দভাণ্ডার', icon: 'bookmark-check' },
          { key: 'panic-sheet', label: 'রিভিশন শিট', href: '/panic-sheet', description: 'পরীক্ষার আগে দ্রুত রিভিশন', icon: 'zap' },
          { key: 'add-word', label: 'নতুন শব্দ যোগ', href: '/add', description: 'নিজের শব্দ কার্ড তৈরি', icon: 'plus-circle' },
        ],
      },
    ],
  },
  {
    key: 'practice',
    label: 'অনুশীলন',
    tagline: 'প্রশ্নব্যাংক, টাইমড মক টেস্ট, গণিত ও ১vs১ ব্যাটল',
    featured: {
      title: '৫০ প্রশ্নের পূর্ণাঙ্গ মক',
      subtitle: 'রিয়েল-টাইম নেগেটিভ মার্কিংসহ নিজেকে যাচাই করুন',
      href: '/mock-test',
      cta: 'মক টেস্ট দিন',
      badge: 'লাইভ',
    },
    sections: [
      {
        title: 'প্রশ্ন ও টেস্ট',
        links: [
          { key: 'live-mock', label: 'আজকের পরীক্ষা', href: '/live', description: 'নির্ধারিত সময়ে ২০ প্রশ্নের লাইভ মক', icon: 'timer', badge: 'লাইভ' },
          { key: 'question-bank', label: 'প্রশ্নব্যাংক', href: '/question-bank', description: 'ব্যাখ্যাসহ হাজারো প্রশ্ন', icon: 'database' },
          { key: 'papers', label: 'বিগত বছরের প্রশ্নপত্র', href: '/papers', description: 'সালভিত্তিক আসল প্রশ্ন', icon: 'scroll-text' },
          { key: 'quiz', label: 'মডেল টেস্ট', href: '/quiz', description: 'টপিকভিত্তিক কুইজ প্র্যাকটিস', icon: 'clipboard-check' },
          { key: 'mock-test', label: '৫০ প্রশ্নের মক', href: '/mock-test', description: 'পূর্ণাঙ্গ পরীক্ষার অভিজ্ঞতা', icon: 'timer' },
          { key: 'flashcards', label: 'ফ্ল্যাশকার্ড', href: '/flashcards', description: 'স্পেসড রিপিটেশন রিভিউ', icon: 'layers' },
          { key: 'cloze', label: 'ক্লজ টেস্ট', href: '/cloze', description: 'শূন্যস্থান ও কনটেক্সট', icon: 'puzzle' },
          { key: 'spelling', label: 'বানান', href: '/spelling', description: 'সঠিক বানান অনুশীলন', icon: 'spell-check' },
          { key: 'packs', label: 'রিপিট রাডার প্যাক', href: '/packs', description: 'বারবার আসা প্রশ্নের প্যাক', icon: 'radar' },
          { key: 'campaign', label: 'ক্যাম্পেইন', href: '/campaign', description: 'চ্যালেঞ্জ ও লিডারবোর্ড', icon: 'flag' },
        ],
      },
      {
        title: 'গণিত ও ফোকাস',
        links: [
          { key: 'math', label: 'গণিত প্র্যাকটিস', href: '/math', description: 'শর্টকাট ও রিটেন সমাধান', icon: 'calculator' },
          { key: 'battle', label: '১vs১ ব্যাটল', href: '/battle', description: 'বন্ধুদের সাথে লাইভ কুইজ', icon: 'swords', badge: 'লাইভ' },
          { key: 'pomodoro', label: 'পোমোডোরো টাইমার', href: '/pomodoro', description: 'গভীর মনোযোগে পড়াশোনা', icon: 'clock' },
          { key: 'planner', label: 'স্টাডি প্ল্যানার', href: '/planner', description: 'দৈনিক লক্ষ্য ও রুটিন', icon: 'calendar-check' },
        ],
      },
    ],
  },
];

export const DIRECT_LINKS: MenuLink[] = [
  { key: 'today', label: 'আজকের পড়া', href: '/today' },
  { key: 'circulars', label: 'সার্কুলার', href: '/circulars' },
];

export const CTA_LINK: MenuLink = { key: 'daily-10-cta', label: 'Daily 10 শুরু করুন', href: '/daily-10' };

export const PROFILE_LINKS: MenuLink[] = [
  { key: 'notebook', label: 'নোটবুক', href: '/notebook' },
  { key: 'mistakes', label: 'ভুলের খাতা', href: '/mistakes' },
  { key: 'progress', label: 'আমার অগ্রগতি', href: '/dashboard' },
  { key: 'feedback', label: 'ফিডব্যাক', href: '/feedback' },
  { key: 'settings', label: 'সেটিংস', href: '/profile' },
];

export function isHrefActive(pathname: string | null | undefined, href: string): boolean {
  if (!pathname) return false;
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function isGroupActive(pathname: string | null | undefined, group: MenuGroup): boolean {
  return group.sections.some((section) => section.links.some((link) => isHrefActive(pathname, link.href)));
}

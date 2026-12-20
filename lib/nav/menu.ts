/**
 * Shared public navigation config (desktop dropdowns + mobile drawers).
 * Keep labels/hrefs here so every surface stays in sync.
 */
export interface MenuLink {
  key: string;
  label: string;
  href: string;
}

export interface MenuSection {
  title: string;
  links: MenuLink[];
}

export interface MenuGroup {
  key: 'prepare' | 'read' | 'practice';
  label: string;
  sections: MenuSection[];
}

export const MENU_GROUPS: MenuGroup[] = [
  {
    key: 'prepare',
    label: 'প্রস্তুতি',
    sections: [
      {
        title: 'পরীক্ষা অনুযায়ী',
        links: [
          { key: 'bcs', label: 'বিসিএস', href: '/prepare/bcs' },
          { key: 'bank-bb-ad', label: 'ব্যাংক-বিবি এডি', href: '/prepare/bb-ad' },
          { key: 'combined-bank', label: 'কম্বাইন্ড ব্যাংক', href: '/prepare/combined-bank' },
          { key: 'ntrca', label: 'এনটিআরসিএ', href: '/prepare/ntrca' },
          { key: 'primary', label: 'প্রাইমারি', href: '/prepare/primary' },
          { key: 'govt', label: 'সরকারি চাকরি', href: '/prepare/govt' },
        ],
      },
      {
        title: 'রুটিন ও লিখিত',
        links: [
          { key: 'bank-ad-60', label: 'BB AD মিশন ট্র্যাকার', href: '/bank-ad-60' },
          { key: 'bank-ad-routine', label: 'BB AD ৬০ দিনের রুটিন', href: '/bank-ad-60/routine' },
          { key: 'bcs-written', label: 'বিসিএস লিখিত', href: '/prepare/bcs/written' },
          { key: 'bank-written', label: 'ব্যাংক লিখিত', href: '/prepare/bank/written' },
          { key: 'focus-writing', label: 'ব্যাংক ফোকাস রাইটিং', href: '/focus-writing' },
        ],
      },
    ],
  },
  {
    key: 'read',
    label: 'পড়া',
    sections: [
      {
        title: 'পড়া ও ভোকাবুলারি',
        links: [
          { key: 'topic-notes', label: 'টপিক নোট', href: '/prepare' },
          { key: 'concept-lab', label: 'কনসেপ্ট ল্যাব', href: '/concept-lab' },
          { key: 'words', label: 'ভোকাবুলারি হাব', href: '/words' },
          { key: 'baghdhara', label: 'বাংলা বাগধারা', href: '/bangla/baghdhara' },
          { key: 'english-idioms', label: 'English Idioms', href: '/english/idioms' },
          { key: 'bangla-shobdo', label: 'বাংলা শব্দ উৎস', href: '/bangla/shobdo' },
          { key: 'bangla-hub', label: 'বাংলা হাব', href: '/bangla' },
          { key: 'hf-333', label: 'ব্যারন ৩৩৩', href: '/high-frequency-333' },
        ],
      },
      {
        title: 'নিউজ ও টুলস',
        links: [
          { key: 'news-archive', label: 'নিউজ আর্কাইভ', href: '/news-archive' },
          { key: 'feed', label: 'প্রস্তুতি ফিড', href: '/feed' },
          { key: 'daily-capsule', label: 'দৈনিক ক্যাপসুল', href: '/daily-capsule' },
          { key: 'translation', label: 'অনুবাদ স্টুডিও', href: '/translation' },
          { key: 'my-words', label: 'আমার শব্দ', href: '/my-words' },
          { key: 'panic-sheet', label: 'রিভিশন শিট', href: '/panic-sheet' },
          { key: 'add-word', label: 'নতুন শব্দ যোগ', href: '/add' },
        ],
      },
    ],
  },
  {
    key: 'practice',
    label: 'অনুশীলন',
    sections: [
      {
        title: 'প্রশ্ন ও টেস্ট',
        links: [
          { key: 'question-bank', label: 'প্রশ্নব্যাংক', href: '/question-bank' },
          { key: 'papers', label: 'বিগত বছরের প্রশ্নপত্র', href: '/papers' },
          { key: 'quiz', label: 'মডেল টেস্ট', href: '/quiz' },
          { key: 'mock-test', label: '৫০ প্রশ্নের মক', href: '/mock-test' },
          { key: 'flashcards', label: 'ফ্ল্যাশকার্ড', href: '/flashcards' },
          { key: 'cloze', label: 'ক্লজ টেস্ট', href: '/cloze' },
          { key: 'spelling', label: 'বানান', href: '/spelling' },
          { key: 'packs', label: 'রিপিট রাডার প্যাক', href: '/packs' },
          { key: 'campaign', label: 'ক্যাম্পেইন', href: '/campaign' },
        ],
      },
      {
        title: 'গণিত ও ফোকাস',
        links: [
          { key: 'math', label: 'গণিত প্র্যাকটিস', href: '/math' },
          { key: 'battle', label: '১vs১ ব্যাটল', href: '/battle' },
          { key: 'pomodoro', label: 'পোমোডোরো টাইমার', href: '/pomodoro' },
          { key: 'planner', label: 'স্টাডি প্ল্যানার', href: '/planner' },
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

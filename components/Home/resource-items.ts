import type { CanonicalExamId } from '../../lib/config/exams';

export type HubCategory = 'all' | 'exams' | 'practice' | 'language' | 'retention';

export interface ResourceItemData {
  key: string;
  title: string;
  desc: string;
  href: string;
  category: Exclude<HubCategory, 'all'>;
  accessLabel: 'ফ্রি' | 'সেভসহ ফ্রি';
  iconKey:
    | 'award'
    | 'target'
    | 'landmark'
    | 'book-marked'
    | 'graduation-cap'
    | 'briefcase'
    | 'zap'
    | 'database'
    | 'scroll-text'
    | 'timer'
    | 'calculator'
    | 'radar'
    | 'swords'
    | 'flag'
    | 'lightbulb'
    | 'flame'
    | 'book-a'
    | 'pen-tool'
    | 'file-edit'
    | 'pill'
    | 'layers'
    | 'rotate-ccw'
    | 'notebook-pen'
    | 'calendar-check'
    | 'clock';
  examTags?: CanonicalExamId[];
  featured?: boolean;
}

export const RESOURCE_ITEMS: ResourceItemData[] = [
  {
    key: 'bcs',
    title: 'বিসিএস প্রিলি ও লিখিত গাইড',
    desc: '২০০ নম্বরের মানবণ্টন, বিষয়ভিত্তিক শর্ট নোট ও ক্যাডার প্রস্তুতির গাইডলাইন।',
    href: '/prepare/bcs',
    category: 'exams',
    accessLabel: 'ফ্রি',
    iconKey: 'award',
    examTags: ['bcs'],
    featured: true,
  },
  {
    key: 'bank-ad-60',
    title: 'BB AD ৬০ দিনের মিশন',
    desc: 'বাংলাদেশ ব্যাংক সহকারী পরিচালক পদের ৬০ দিনের দৈনিক রুটিন ও ট্র্যাকার।',
    href: '/bank-ad-60',
    category: 'exams',
    accessLabel: 'সেভসহ ফ্রি',
    iconKey: 'target',
    examTags: ['bb-ad'],
    featured: true,
  },
  {
    key: 'combined-bank',
    title: 'সমন্বিত ব্যাংক প্রস্তুতি',
    desc: 'সিনিয়র অফিসার ও অফিসার পরীক্ষার ম্যাথ, ইংলিশ ও ফোকাস রাইটিং ট্র্যাক।',
    href: '/prepare/combined-bank',
    category: 'exams',
    accessLabel: 'ফ্রি',
    iconKey: 'landmark',
    examTags: ['combined-bank', 'bb-ad'],
  },
  {
    key: 'primary',
    title: 'প্রাইমারি শিক্ষক নিয়োগ',
    desc: '৮০ নম্বরের প্রাইমারি পরীক্ষার বাংলা, ইংরেজি, গণিত ও সাধারণ জ্ঞান।',
    href: '/prepare/primary',
    category: 'exams',
    accessLabel: 'ফ্রি',
    iconKey: 'book-marked',
    examTags: ['primary'],
  },
  {
    key: 'ntrca',
    title: 'এনটিআরসিএ শিক্ষক নিবন্ধন',
    desc: 'স্কুল ও কলেজ পর্যায়ের প্রিলিমিনারি সিলেবাস ও বিগত প্রশ্ন বিশ্লেষণ।',
    href: '/prepare/ntrca',
    category: 'exams',
    accessLabel: 'ফ্রি',
    iconKey: 'graduation-cap',
    examTags: ['ntrca'],
  },
  {
    key: 'govt',
    title: 'মন্ত্রণালয় ও সরকারি চাকরি',
    desc: 'নন-ক্যাডার, অডিটর ও মন্ত্রণালয়ের নিয়োগ পরীক্ষার সমন্বিত প্রস্তুতি।',
    href: '/prepare/govt',
    category: 'exams',
    accessLabel: 'ফ্রি',
    iconKey: 'briefcase',
    examTags: ['govt'],
  },
  {
    key: 'daily-10',
    title: 'আজকের ১০ (Daily 10)',
    desc: 'প্রতিদিন ১০টি যাচাই করা প্রশ্ন — ৫ মিনিটে রিয়েল-টাইম স্কোর ও ব্যাখ্যা।',
    href: '/daily-10',
    category: 'practice',
    accessLabel: 'ফ্রি',
    iconKey: 'zap',
    examTags: ['bcs', 'bb-ad', 'combined-bank', 'primary', 'ntrca', 'govt'],
    featured: true,
  },
  {
    key: 'question-bank',
    title: 'প্রশ্নব্যাংক',
    desc: 'বিষয় ও টপিকভিত্তিক হাজারো প্রশ্ন বিস্তারিত ব্যাখ্যা ও সূত্রসহ।',
    href: '/question-bank',
    category: 'practice',
    accessLabel: 'ফ্রি',
    iconKey: 'database',
    examTags: ['bcs', 'bb-ad', 'combined-bank', 'primary', 'ntrca', 'govt'],
    featured: true,
  },
  {
    key: 'papers',
    title: 'বিগত বছরের প্রশ্নপত্র',
    desc: 'সাল ও পরীক্ষাভিত্তিক আসল প্রশ্নপত্র ধরে সরাসরি অনুশীলন করুন।',
    href: '/papers',
    category: 'practice',
    accessLabel: 'ফ্রি',
    iconKey: 'scroll-text',
    examTags: ['bcs', 'bb-ad', 'combined-bank', 'primary', 'ntrca'],
  },
  {
    key: 'mock-test',
    title: '৫০ প্রশ্নের পূর্ণাঙ্গ মক',
    desc: 'সময়সীমা ও নেগেটিভ মার্কিংসহ আসল পরীক্ষার পরিবেশে নিজেকে যাচাই।',
    href: '/mock-test',
    category: 'practice',
    accessLabel: 'সেভসহ ফ্রি',
    iconKey: 'timer',
    examTags: ['bcs', 'bb-ad', 'combined-bank', 'primary'],
    featured: true,
  },
  {
    key: 'math',
    title: 'গণিত প্র্যাকটিস স্টুডিও',
    desc: 'ব্যাংক ও বিসিএস গণিতের শর্টকাট কৌশল এবং লিখিত ধাপ-ভিত্তিক সমাধান।',
    href: '/math',
    category: 'practice',
    accessLabel: 'ফ্রি',
    iconKey: 'calculator',
    examTags: ['bb-ad', 'combined-bank', 'bcs', 'primary'],
    featured: true,
  },
  {
    key: 'packs',
    title: 'রিপিট রাডার প্যাক',
    desc: 'বিগত পরীক্ষায় বারবার আসা হাই-ইয়েল্ড প্রশ্নের বিশেষ কিউরেটেড প্যাক।',
    href: '/packs',
    category: 'practice',
    accessLabel: 'ফ্রি',
    iconKey: 'radar',
    examTags: ['bcs', 'primary', 'ntrca', 'govt'],
  },
  {
    key: 'battle',
    title: '১vs১ লাইভ কুইজ ব্যাটল',
    desc: 'বন্ধু বা সহপাঠীর সাথে লাইভ কুইজে অংশ নিয়ে গতি ও নির্ভুলতা বাড়ান।',
    href: '/battle',
    category: 'practice',
    accessLabel: 'সেভসহ ফ্রি',
    iconKey: 'swords',
    examTags: ['bcs', 'bb-ad', 'combined-bank'],
  },
  {
    key: 'campaign',
    title: 'প্রস্তুতি ক্যাম্পেইন ও লিডারবোর্ড',
    desc: 'সাপ্তাহিক চ্যালেঞ্জে অংশ নিন এবং নিজের অবস্থান অন্যদের সাথে তুলনা করুন।',
    href: '/campaign',
    category: 'practice',
    accessLabel: 'সেভসহ ফ্রি',
    iconKey: 'flag',
  },
  {
    key: 'concept-lab',
    title: 'কনসেপ্ট ল্যাব',
    desc: 'কঠিন গ্রামার, বিজ্ঞান ও অর্থনীতির মূল ধারণা সহজ ভিজ্যুয়াল কার্ডে।',
    href: '/concept-lab',
    category: 'language',
    accessLabel: 'ফ্রি',
    iconKey: 'lightbulb',
    examTags: ['bcs', 'bb-ad', 'combined-bank'],
    featured: true,
  },
  {
    key: 'words',
    title: 'ভোকাবুলারি হাব ও ব্যারন ৩৩৩',
    desc: 'হাই-ফ্রিকোয়েন্সি ইংরেজি শব্দ, বাংলা অর্থ, সমার্থক শব্দ ও ব্যবহারের উদাহরণ।',
    href: '/high-frequency-333',
    category: 'language',
    accessLabel: 'ফ্রি',
    iconKey: 'flame',
    examTags: ['bb-ad', 'combined-bank', 'bcs'],
    featured: true,
  },
  {
    key: 'bangla',
    title: 'বাংলা হাব ও প্রমিত বাগধারা',
    desc: 'ণ-ত্ব/ষ-ত্ব বানান, বাগধারা, কারক, শব্দ উৎস ও সাহিত্য এক জায়গায়।',
    href: '/bangla',
    category: 'language',
    accessLabel: 'ফ্রি',
    iconKey: 'book-a',
    examTags: ['bcs', 'primary', 'ntrca', 'govt'],
  },
  {
    key: 'translation',
    title: 'অনুবাদ স্টুডিও',
    desc: 'ব্যাংক ও বিসিএস লিখিত পরীক্ষার প্যাসেজ অনুবাদের নিয়মিত চর্চা।',
    href: '/translation',
    category: 'language',
    accessLabel: 'ফ্রি',
    iconKey: 'pen-tool',
    examTags: ['bb-ad', 'combined-bank', 'bcs'],
  },
  {
    key: 'focus-writing',
    title: 'ফোকাস রাইটিং ও ডাটা ভল্ট',
    desc: 'ব্যাংক ও বিসিএস লিখিত রচনার জন্য যাচাইকৃত অর্থনৈতিক তথ্য ও মডেল উত্তর।',
    href: '/focus-writing',
    category: 'language',
    accessLabel: 'ফ্রি',
    iconKey: 'file-edit',
    examTags: ['bb-ad', 'combined-bank', 'bcs'],
    featured: true,
  },
  {
    key: 'today',
    title: 'আজকের পড়া ও ডেইলি ক্যাপসুল',
    desc: 'প্রতিদিনের নির্বাচিত কারেন্ট অ্যাফেয়ার্স, ৫টি শব্দ ও ৫টি কুইজ একসাথে।',
    href: '/today',
    category: 'retention',
    accessLabel: 'ফ্রি',
    iconKey: 'pill',
    examTags: ['bcs', 'bb-ad', 'combined-bank', 'primary', 'ntrca', 'govt'],
    featured: true,
  },
  {
    key: 'flashcards',
    title: 'SM-2 স্পেসড ফ্ল্যাশকার্ড',
    desc: 'ভুলে যাওয়ার আগেই বৈজ্ঞানিক সময়ে পুরনো শব্দ ও প্রশ্ন রিভিশনে নিয়ে আসে।',
    href: '/flashcards',
    category: 'retention',
    accessLabel: 'সেভসহ ফ্রি',
    iconKey: 'layers',
  },
  {
    key: 'mistakes',
    title: 'স্বয়ংক্রিয় ভুলের খাতা',
    desc: 'কুইজ বা মকে ভুল করা প্রতিটি প্রশ্ন আলাদাভাবে সংরক্ষিত থাকে দ্রুত রিভিশনের জন্য।',
    href: '/mistakes',
    category: 'retention',
    accessLabel: 'সেভসহ ফ্রি',
    iconKey: 'rotate-ccw',
    featured: true,
  },
  {
    key: 'notebook',
    title: 'ব্যক্তিগত নোটবুক ও প্যানিক শিট',
    desc: 'নিজের সংরক্ষিত নোটস এবং পরীক্ষার আগের রাতে ১-ক্লিকে প্রিন্ট রিভিশন শিট।',
    href: '/panic-sheet',
    category: 'retention',
    accessLabel: 'সেভসহ ফ্রি',
    iconKey: 'notebook-pen',
  },
  {
    key: 'planner',
    title: 'স্টাডি প্ল্যানার ও পোমোডোরো',
    desc: 'দৈনিক পড়ার লক্ষ্য সেট করুন এবং ফোকাস টাইমার দিয়ে মনোযোগ ধরে রাখুন।',
    href: '/planner',
    category: 'retention',
    accessLabel: 'সেভসহ ফ্রি',
    iconKey: 'calendar-check',
  },
  {
    key: 'pomodoro',
    title: 'পোমোডোরো ফোকাস টাইমার',
    desc: 'ফুলস্ক্রিন ডিস্ট্র্যাকশন-ফ্রি স্টাডি টাইমার এবং পড়ার সময় বিশ্লেষণ।',
    href: '/pomodoro',
    category: 'retention',
    accessLabel: 'ফ্রি',
    iconKey: 'clock',
  },
];

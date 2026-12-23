/**
 * Canonical registry of target exams across Landing, Auth, Profile, Dashboard, and /prepare.
 * Keeps labels, slugs, matrix IDs, and localStorage persistence in sync.
 */

import type { ExamId } from './exam-syllabus-config';

export type CanonicalExamId =
  | 'bcs'
  | 'bb-ad'
  | 'combined-bank'
  | 'primary'
  | 'ntrca'
  | 'govt';

export interface CanonicalExam {
  id: CanonicalExamId;
  shortLabelBn: string;
  labelBn: string;
  badgeBn: string;
  prepareSlug: string;
  mockHref: string;
  specialHref?: string;
  specialLabelBn?: string;
  matrixId: ExamId;
  habitTab: 'bcs' | 'bank' | 'primary';
  marksInfoBn: string;
  timeInfoBn: string;
  focusAreasBn: string[];
  aliases: string[];
}

export const DESIRED_EXAM_STORAGE_KEY = 'owlprep_desired_exam';

export const CANONICAL_EXAMS: CanonicalExam[] = [
  {
    id: 'bcs',
    shortLabelBn: 'বিসিএস',
    labelBn: 'বিসিএস প্রিলিমিনারি (BCS)',
    badgeBn: 'ক্যাডার সার্ভিস',
    prepareSlug: 'bcs',
    mockHref: '/prepare/bcs/mock',
    matrixId: 'bcs',
    habitTab: 'bcs',
    marksInfoBn: '২০০ নম্বর · ২০০ প্রশ্ন',
    timeInfoBn: '১২০ মিনিট · -০.৫০ নেগেটিভ',
    focusAreasBn: ['বাংলা ও ইংরেজি', 'বাংলাদেশ ও আন্তর্জাতিক', 'গাণিতিক যুক্তি ও বিজ্ঞান'],
    aliases: ['bcs', 'বিসিএস', 'বিসিএস প্রিলিমিনারি (BCS)', 'বিসিএস প্রিলিমিনারি ও লিখিত (BCS)'],
  },
  {
    id: 'bb-ad',
    shortLabelBn: 'বাংলাদেশ ব্যাংক AD',
    labelBn: 'বাংলাদেশ ব্যাংক এডি (BB AD)',
    badgeBn: 'হট ট্র্যাক',
    prepareSlug: 'bb-ad',
    mockHref: '/prepare/bb-ad/mock',
    specialHref: '/bank-ad-60',
    specialLabelBn: '৬০ দিনের BB AD মিশন শুরু করুন',
    matrixId: 'bank_ad',
    habitTab: 'bank',
    marksInfoBn: '১০০ নম্বর · ১০০ প্রশ্ন',
    timeInfoBn: '৬০ মিনিট · -০.২৫ নেগেটিভ',
    focusAreasBn: ['Analytical & Math', 'English Vocabulary & Grammar', 'Banking & Current GK'],
    aliases: ['bb-ad', 'bb_ad', 'bank_ad', 'বাংলাদেশ ব্যাংক', 'বাংলাদেশ ব্যাংক এডি (BB AD)', 'বাংলাদেশ ব্যাংক সহকারী পরিচালক (AD)'],
  },
  {
    id: 'combined-bank',
    shortLabelBn: 'সমন্বিত ব্যাংক',
    labelBn: 'সমন্বিত ব্যাংক (Combined Bank)',
    badgeBn: '৮/৯ ব্যাংক',
    prepareSlug: 'combined-bank',
    mockHref: '/prepare/combined-bank/mock',
    matrixId: 'bank_so',
    habitTab: 'bank',
    marksInfoBn: '১০০ নম্বর · ১০০ প্রশ্ন',
    timeInfoBn: '৬০ মিনিট · -০.২৫ নেগেটিভ',
    focusAreasBn: ['Bank Math & DI', 'English & Comprehension', 'Computer & General Knowledge'],
    aliases: ['combined-bank', 'bank_so', 'bank', 'কম্বাইন্ড ব্যাংক অফিসার', 'সমন্বিত ব্যাংক (Combined Bank)'],
  },
  {
    id: 'primary',
    shortLabelBn: 'প্রাইমারি',
    labelBn: 'প্রাইমারি শিক্ষক নিয়োগ',
    badgeBn: 'DPE সহকারী শিক্ষক',
    prepareSlug: 'primary',
    mockHref: '/prepare/primary/mock',
    matrixId: 'primary',
    habitTab: 'primary',
    marksInfoBn: '৮০ নম্বর · ৮০ প্রশ্ন',
    timeInfoBn: '৬০ মিনিট · -০.২৫ নেগেটিভ',
    focusAreasBn: ['বাংলা ব্যাকরণ ও সাহিত্য', 'প্রাথমিক গণিত ও শর্টকাট', 'ইংরেজি ও সাধারণ জ্ঞান'],
    aliases: ['primary', 'প্রাইমারি', 'প্রাইমারি শিক্ষক নিয়োগ', 'সরকারি প্রাথমিক বিদ্যালয় সহকারী শিক্ষক'],
  },
  {
    id: 'ntrca',
    shortLabelBn: 'NTRCA',
    labelBn: 'শিক্ষক নিবন্ধন (NTRCA)',
    badgeBn: 'স্কুল ও কলেজ',
    prepareSlug: 'ntrca',
    mockHref: '/prepare/ntrca/mock',
    matrixId: 'primary',
    habitTab: 'primary',
    marksInfoBn: '১০০ নম্বর · ১০০ প্রশ্ন',
    timeInfoBn: '৬০ মিনিট · -০.২৫ নেগেটিভ',
    focusAreasBn: ['বাংলা ও ইংরেজি', 'সাধারণ গণিত', 'সাধারণ জ্ঞান ও প্যাডাগজি'],
    aliases: ['ntrca', 'এনটিআরসিএ', 'শিক্ষক নিবন্ধন (NTRCA)'],
  },
  {
    id: 'govt',
    shortLabelBn: 'সরকারি চাকরি',
    labelBn: 'সাধারণ প্রস্তুতি (Govt Job)',
    badgeBn: 'মন্ত্রণালয় ও পিএসসি',
    prepareSlug: 'govt',
    mockHref: '/prepare/govt/mock',
    matrixId: 'bcs',
    habitTab: 'bcs',
    marksInfoBn: '১০০ নম্বর · ১০০ প্রশ্ন',
    timeInfoBn: '৬০ মিনিট · বিগত প্যাটার্ন',
    focusAreasBn: ['বাংলা ও ইংরেজি', 'সাধারণ জ্ঞান', 'গণিত ও মানসিক দক্ষতা'],
    aliases: ['govt', 'general', 'সাধারণ প্রস্তুতি', 'সকল সরকারি চাকরি (General Gov)'],
  },
];

export const DEFAULT_CANONICAL_EXAM = CANONICAL_EXAMS[0];

export function getCanonicalExam(id?: string | null): CanonicalExam {
  if (!id) return DEFAULT_CANONICAL_EXAM;
  return CANONICAL_EXAMS.find((e) => e.id === id) || DEFAULT_CANONICAL_EXAM;
}

export function resolveExamByAnyLabel(raw?: string | null): CanonicalExam {
  if (!raw || !raw.trim()) return DEFAULT_CANONICAL_EXAM;
  const normalized = raw.trim().toLowerCase();
  for (const exam of CANONICAL_EXAMS) {
    if (
      exam.id === normalized ||
      exam.labelBn.toLowerCase() === normalized ||
      exam.shortLabelBn.toLowerCase() === normalized ||
      exam.aliases.some((a) => a.toLowerCase() === normalized)
    ) {
      return exam;
    }
  }
  if (normalized.includes('bb') || normalized.includes('বাংলাদেশ ব্যাংক') || normalized.includes('ad')) {
    return getCanonicalExam('bb-ad');
  }
  if (normalized.includes('bank') || normalized.includes('ব্যাংক') || normalized.includes('সমন্বিত')) {
    return getCanonicalExam('combined-bank');
  }
  if (normalized.includes('primary') || normalized.includes('প্রাইমারি') || normalized.includes('প্রাথমিক')) {
    return getCanonicalExam('primary');
  }
  if (normalized.includes('ntrca') || normalized.includes('নিবন্ধন')) {
    return getCanonicalExam('ntrca');
  }
  if (normalized.includes('govt') || normalized.includes('সাধারণ') || normalized.includes('মন্ত্রণালয়')) {
    return getCanonicalExam('govt');
  }
  return DEFAULT_CANONICAL_EXAM;
}

export function getStoredDesiredExamId(): CanonicalExamId | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(DESIRED_EXAM_STORAGE_KEY);
    if (raw && CANONICAL_EXAMS.some((e) => e.id === raw)) {
      return raw as CanonicalExamId;
    }
  } catch {
    /* ignore */
  }
  return null;
}

export function setStoredDesiredExamId(id: CanonicalExamId): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(DESIRED_EXAM_STORAGE_KEY, id);
    window.dispatchEvent(new CustomEvent('owlprep-exam-changed', { detail: { examId: id } }));
  } catch {
    /* ignore */
  }
}

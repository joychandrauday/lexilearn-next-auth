/**
 * OwlPrep question-bank taxonomy (Bangla-first).
 *
 * The bank tags every question with one of 12 canonical subjects and 104
 * canonical topics (data/question-bank/reports/topic-taxonomy.md). Raw source
 * strings are kept on the document as subjectRaw/topicRaw for fidelity, but
 * nothing user-facing should render a raw English topic without a Bangla
 * label (§0.1).
 *
 * Topic labels live in question-bank-topics.json so the plain-node import
 * script (scripts/import-question-bank.mjs) can read the exact same map.
 */
import TOPIC_LABELS from './question-bank-topics.json';

export const CANONICAL_SUBJECTS = [
  'Bangla',
  'English',
  'Mathematics',
  'Mental Ability & Analytical',
  'Bangladesh Affairs',
  'International Affairs',
  'General Knowledge',
  'Banking & GK',
  'ICT',
  'General Science',
  'Geography & Environment',
  'Ethics & Governance',
] as const;

export type CanonicalSubject = (typeof CANONICAL_SUBJECTS)[number];

export const SUBJECT_LABEL_BN: Record<CanonicalSubject, string> = {
  Bangla: 'বাংলা',
  English: 'ইংরেজি',
  Mathematics: 'গণিত',
  'Mental Ability & Analytical': 'মেধা ও বিশ্লেষণী দক্ষতা',
  'Bangladesh Affairs': 'বাংলাদেশ বিষয়াবলি',
  'International Affairs': 'আন্তর্জাতিক বিষয়াবলি',
  'General Knowledge': 'সাধারণ জ্ঞান',
  'Banking & GK': 'ব্যাংকিং ও সাধারণ জ্ঞান',
  ICT: 'তথ্য ও যোগাযোগ প্রযুক্তি',
  'General Science': 'সাধারণ বিজ্ঞান',
  'Geography & Environment': 'ভূগোল ও পরিবেশ',
  'Ethics & Governance': 'নৈতিকতা ও সুশাসন',
};

/**
 * Legacy site `subject` enum is coarse (it predates the 12-subject taxonomy).
 * Canonical subject is always preserved in `subjectCanonical`; this mapping
 * only keeps the old UI/filters working.
 */
export const SITE_SUBJECT_BY_CANONICAL: Record<
  CanonicalSubject,
  'bangla' | 'english' | 'math' | 'bangladesh' | 'international' | 'science_it' | 'general' | 'banking'
> = {
  Bangla: 'bangla',
  English: 'english',
  Mathematics: 'math',
  'Mental Ability & Analytical': 'math',
  'Bangladesh Affairs': 'bangladesh',
  'International Affairs': 'international',
  'General Knowledge': 'general',
  'Banking & GK': 'banking',
  ICT: 'science_it',
  'General Science': 'science_it',
  'Geography & Environment': 'general',
  'Ethics & Governance': 'bangladesh',
};

export const SITE_SUBJECT_LABEL_BN: Record<string, string> = {
  bangla: 'বাংলা ভাষা ও সাহিত্য',
  english: 'ইংরেজি ভাষা ও সাহিত্য',
  math: 'গণিত ও মানসিক দক্ষতা',
  bangladesh: 'বাংলাদেশ বিষয়াবলি',
  international: 'আন্তর্জাতিক বিষয়াবলি',
  science_it: 'বিজ্ঞান ও তথ্যপ্রযুক্তি',
  general: 'সাধারণ জ্ঞান',
  banking: 'ব্যাংকিং ও অর্থনীতি',
};

/** Bangla display label per canonical topic (104 topics). */
export const TOPIC_LABEL_BN: Record<string, string> = TOPIC_LABELS as Record<string, string>;

export function getSubjectLabelBn(canonical?: string | null): string {
  if (!canonical) return '';
  return SUBJECT_LABEL_BN[canonical as CanonicalSubject] || canonical;
}

export function getTopicLabelBn(topic?: string | null): string {
  if (!topic) return '';
  return TOPIC_LABEL_BN[topic] || topic;
}

export function mapToSiteSubject(canonical?: string | null): string {
  if (!canonical) return 'general';
  return SITE_SUBJECT_BY_CANONICAL[canonical as CanonicalSubject] || 'general';
}

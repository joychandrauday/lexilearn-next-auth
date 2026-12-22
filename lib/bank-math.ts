import alligation from '../data/bank-math/alligation-or-mixture.json';
import area from '../data/bank-math/area.json';
import ratio from '../data/bank-math/ratio-and-proportion.json';
import height from '../data/bank-math/height-and-distance.json';
import trains from '../data/bank-math/problems-on-trains.json';
import timeWork from '../data/bank-math/time-and-work.json';
import boats from '../data/bank-math/boats-and-streams.json';

export interface BankMathVariant {
  exam: string | null;
  question: string;
  options: Record<string, string>;
  answer: string | null;
}

export interface BankMathQuestion {
  n: number;
  question: string;
  options: Record<string, string>;
  answer: string | null;
  exam: string | null;
  variant: BankMathVariant | null;
  solution: string | null;
}

export interface BankMathTopic {
  slug: string;
  titleEn: string;
  titleBn: string;
  desc: string;
  questions: BankMathQuestion[];
}

export const BANK_MATH_TOPICS = [
  alligation,
  area,
  ratio,
  height,
  trains,
  timeWork,
  boats,
] as unknown as BankMathTopic[];

export function getBankMathTopic(slug: string): BankMathTopic | undefined {
  return BANK_MATH_TOPICS.find((t) => t.slug === slug);
}

export function topicStats(topic: BankMathTopic) {
  return {
    total: topic.questions.length,
    examTagged: topic.questions.filter((q) => q.exam || q.variant).length,
    variants: topic.questions.filter((q) => q.variant).length,
  };
}

// Repaired solutions (fraction reconstruction) keyed "<file>#<n>"; null = omit garbled.
import overridesA from '../data/bank-math/solution-overrides-a.json';
import overridesB from '../data/bank-math/solution-overrides-b.json';

const SOLUTION_OVERRIDES = {
  ...(overridesA as Record<string, string | null>),
  ...(overridesB as Record<string, string | null>),
};

const TOPIC_FILE: Record<string, string> = {
  'alligation-or-mixture': 'alligation-or-mixture.json',
  area: 'area.json',
  'ratio-and-proportion': 'ratio-and-proportion.json',
  'height-and-distance': 'height-and-distance.json',
  'problems-on-trains': 'problems-on-trains.json',
  'time-and-work': 'time-and-work.json',
  'boats-and-streams': 'boats-and-streams.json',
};

for (const topic of BANK_MATH_TOPICS) {
  const file = TOPIC_FILE[topic.slug];
  for (const q of topic.questions) {
    const key = `${topic.slug}#${q.n}`;
    if (key in SOLUTION_OVERRIDES) q.solution = SOLUTION_OVERRIDES[key];
  }
}

// Alligation cross-diagram data for the classic rule-of-alligation examples.
export const ALLIGATION_DIAGRAMS: Record<number, {
  cheaper: string; dearer: string; mean: string;
  diffCheaperSide: string; diffDearerSide: string; ratio: string;
  cheaperLabel?: string; dearerLabel?: string;
}> = {
  1: { cheaper: 'Tk 9.30', dearer: 'Tk 10.80', mean: 'Tk 10', diffCheaperSide: '0.80', diffDearerSide: '0.70', ratio: '80 : 70 = 8 : 7' },
  5: { cheaper: '[[2/5]]', dearer: '[[4/7]]', mean: '[[1/2]]', diffCheaperSide: '[[1/14]]', diffDearerSide: '[[1/10]]', ratio: '[[1/10]] : [[1/14]] = 7 : 5', cheaperLabel: 'B-তে দুধ', dearerLabel: 'A-তে দুধ' },
  6: { cheaper: 'Tk 15', dearer: 'Tk 20', mean: 'Tk 16.50', diffCheaperSide: '3.50', diffDearerSide: '1.50', ratio: '35 : 15 = 7 : 3' },
  7: { cheaper: 'Tk 62', dearer: 'Tk 72', mean: 'Tk 64.50', diffCheaperSide: '7.50', diffDearerSide: '2.50', ratio: '750 : 250 = 3 : 1' },
  10: { cheaper: '[[7/13]]', dearer: '[[5/7]]', mean: '[[8/13]]', diffCheaperSide: '[[9/91]]', diffDearerSide: '[[1/13]]', ratio: '[[1/13]] : [[9/91]] = 7 : 9', cheaperLabel: 'B-তে স্পিরিট', dearerLabel: 'A-তে স্পিরিট' },
};

// Generic cleanup for solutions without a manual override.
for (const topic of BANK_MATH_TOPICS) {
  for (const q of topic.questions) {
    if (!q.solution) continue;
    let s = q.solution;
    s = s.split(/[\u0980-\u09FF]/)[0].trim(); // strip garbled Bangla tail
    s = s.replace(/\b(cm|m|km)2\b/g, '$1²').replace(/\b(cm|m|km)3\b/g, '$1³');
    if (!s.includes('\n')) {
      s = s.replace(/\s+(∴|Hence|Therefore|Thus)\b/g, '\n$1');
    }
    q.solution = s || null;
  }
}

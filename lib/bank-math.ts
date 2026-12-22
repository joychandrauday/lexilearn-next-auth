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

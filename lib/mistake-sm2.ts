import { calculateSM2, SM2Rating } from './sm2';

export interface StoredSm2 {
  ease: number;
  interval: number;
  repetitions: number;
  dueDate: Date;
}

/** Apply an SM-2 rating to a mistake's stored schedule. */
export function nextSm2(current: Partial<StoredSm2> | undefined | null, rating: SM2Rating): StoredSm2 {
  const out = calculateSM2({
    interval: current?.interval || 0,
    reviewCount: current?.repetitions || 0,
    easeFactor: current?.ease || 2.5,
    rating,
  });
  return {
    ease: out.easeFactor,
    interval: out.interval,
    repetitions: out.reviewCount,
    dueDate: out.nextReviewAt,
  };
}

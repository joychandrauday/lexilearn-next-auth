import { calculateSM2, SM2Rating } from './sm2';

export interface StoredSm2 {
  ease: number;
  interval: number;
  repetitions: number;
  dueDate: Date;
}

/**
 * Apply an SM-2 rating to a mistake's stored schedule with explicit 1 / 3 / 7 / 14d
 * spaced-repetition intervals for retention reviews.
 */
export function nextSm2(current: Partial<StoredSm2> | undefined | null, rating: SM2Rating): StoredSm2 {
  const prevReps = current?.repetitions || 0;
  const out = calculateSM2({
    interval: current?.interval || 0,
    reviewCount: prevReps,
    easeFactor: current?.ease || 2.5,
    rating,
  });

  let interval = out.interval;
  let repetitions = out.reviewCount;
  if (rating === 'again') {
    interval = 1;
    repetitions = 0;
  } else if (rating === 'hard') {
    interval = 1;
  } else if (rating === 'good') {
    interval = prevReps === 0 ? 1 : prevReps === 1 ? 3 : prevReps === 2 ? 7 : 14;
  } else if (rating === 'easy') {
    interval = prevReps === 0 ? 3 : prevReps === 1 ? 7 : 14;
  }

  const dueDate = new Date(Date.now() + interval * 24 * 60 * 60 * 1000);

  return {
    ease: out.easeFactor,
    interval,
    repetitions,
    dueDate,
  };
}

/**
 * Test scoring (pure). Net score = correct − wrong × negativeMark.
 * Worked example (BCS, −0.50): 120 correct, 40 wrong, 40 blank → net 100.
 */

export interface ScoreInput {
  total: number;
  correct: number;
  wrong: number;
  blank: number;
  negativeMark: number;
}

export interface ScoreResult {
  correct: number;
  wrong: number;
  blank: number;
  netScore: number;
}

export function scoreAttempt(input: ScoreInput): ScoreResult {
  const correct = Math.max(0, Math.floor(input.correct));
  const wrong = Math.max(0, Math.floor(input.wrong));
  const blank = Math.max(0, input.total - correct - wrong);
  const netScore = Math.round((correct - wrong * input.negativeMark) * 100) / 100;
  return { correct, wrong, blank, netScore };
}

export function overtimeSeconds(elapsedSeconds: number, durationMinutes: number): number {
  return Math.max(0, Math.floor(elapsedSeconds) - durationMinutes * 60);
}

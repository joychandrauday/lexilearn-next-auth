/**
 * Deterministic test-set generation (pure selection helpers).
 *
 * The same set slug always produces the same questions in the same order:
 * ordering derives from a seeded hash of `seed:sourceId` (see lib/seeded.ts),
 * never Math.random. Numbered sets share this property; per-set overlap
 * exclusion happens at generation time in lib/prepare/test-sets.ts.
 */
import { hashSeed } from '../seeded';

export interface SelectableQuestion {
  sourceId: string;
  repeatGroupId?: string | null;
}

/** Mulberry32 PRNG seeded from a string — for intra-pool shuffles. */
export function seededRng(seed: string): () => number {
  let state = hashSeed(seed) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic shuffle: same (items, seed) -> same order for everyone. */
export function seededShuffle<T>(items: T[], seed: string, key: (item: T) => string): T[] {
  return [...items].sort((a, b) => hashSeed(`${seed}:${key(a)}`) - hashSeed(`${seed}:${key(b)}`));
}

/**
 * Pick up to `count` questions from a seeded order, capping how many may
 * come from one repeat group (a repeated question should not dominate a set).
 */
export function pickWithRepeatCap<T extends SelectableQuestion>(
  ordered: T[],
  count: number,
  repeatCap = 2
): T[] {
  const picked: T[] = [];
  const perGroup = new Map<string, number>();
  for (const q of ordered) {
    if (picked.length >= count) break;
    const g = q.repeatGroupId || '';
    if (g) {
      const n = perGroup.get(g) || 0;
      if (n >= repeatCap) continue;
      perGroup.set(g, n + 1);
    }
    picked.push(q);
  }
  if (picked.length < count) {
    // Pool smaller than quota (or cap too tight): fill honestly from the rest.
    const pickedIds = new Set(picked.map((q) => q.sourceId));
    for (const q of ordered) {
      if (picked.length >= count) break;
      if (!pickedIds.has(q.sourceId)) picked.push(q);
    }
  }
  return picked;
}

/**
 * Allocate `total` slots across topics proportionally to frequency weights
 * (largest-remainder method so allocations sum exactly to total).
 */
export function allocateProportional(
  weights: Array<{ key: string; weight: number }>,
  total: number
): Map<string, number> {
  const out = new Map<string, number>();
  const sum = weights.reduce((s, w) => s + Math.max(0, w.weight), 0);
  if (total <= 0 || sum <= 0) {
    for (const w of weights) out.set(w.key, 0);
    return out;
  }
  const raw = weights.map((w) => ({ key: w.key, exact: (Math.max(0, w.weight) / sum) * total }));
  let assigned = 0;
  for (const r of raw) {
    const base = Math.floor(r.exact);
    out.set(r.key, base);
    assigned += base;
  }
  const byRemainder = [...raw].sort((a, b) => b.exact % 1 - (a.exact % 1));
  let i = 0;
  while (assigned < total && byRemainder.length > 0) {
    const key = byRemainder[i % byRemainder.length].key;
    out.set(key, (out.get(key) || 0) + 1);
    assigned += 1;
    i += 1;
  }
  return out;
}

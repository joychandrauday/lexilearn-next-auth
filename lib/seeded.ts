/**
 * Deterministic "random" helpers: same input -> same output on every server,
 * no Math.random. Used by Today and Daily 10 so everyone gets the same set
 * for a given Dhaka date.
 */
export function hashSeed(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function seededSort<T>(items: T[], seed: string, key: (item: T) => string): T[] {
  return [...items].sort(
    (a, b) => hashSeed(`${seed}:${key(a)}`) - hashSeed(`${seed}:${key(b)}`)
  );
}

/**
 * Deterministic pseudo-randomness, seeded by a string.
 *
 * Every fabricated number in the prototype — floor prices, offer spreads, sale
 * history, holder counts — comes through here, keyed on something stable like a
 * collectible's outpoint. That buys two things: the server and the client agree
 * (no hydration mismatch on a page full of prices), and a card is worth the
 * same on Tuesday as it was on Monday.
 */

/** xmur3 — string to a well-mixed 32-bit seed. */
function seedFrom(str: string): number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i += 1) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}

export interface Rng {
  /** 0 ≤ x < 1 */
  next(): number;
  /** min ≤ x < max */
  range(min: number, max: number): number;
  /** min ≤ n ≤ max, integer */
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  /** true with probability p */
  chance(p: number): boolean;
  /** A new, independent stream derived from this one's seed. */
  fork(label: string): Rng;
}

export function rng(seed: string): Rng {
  let a = seedFrom(seed);
  const next = (): number => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const api: Rng = {
    next,
    range: (min, max) => min + next() * (max - min),
    int: (min, max) => Math.floor(min + next() * (max - min + 1)),
    pick: (items) => items[Math.floor(next() * items.length)],
    chance: (p) => next() < p,
    fork: (label) => rng(`${seed}::${label}`),
  };
  return api;
}

/**
 * A stable 0–1 value for a key, without holding a stream. Useful for "is this
 * one listed?" style decisions scattered across components.
 */
export function hashUnit(key: string): number {
  return seedFrom(key) / 4294967296;
}

/**
 * A short, stable id for a string.
 *
 * Same mixer as the seeds, printed rather than used — for the places that need
 * one string to stand in for another and need the same answer every time, like
 * a deck restored twice from the same twelve words landing on the deck it
 * already made rather than on a second copy of it.
 */
export function fingerprint(key: string): string {
  return seedFrom(key).toString(36).padStart(7, "0");
}

/**
 * Normal-ish distribution via the mean of three draws, so fabricated prices
 * cluster around a floor instead of spreading flat across the range — which is
 * what a real order book looks like and a uniform random never does.
 */
export function clustered(r: Rng, min: number, max: number, skew = 1): number {
  const t = (r.next() + r.next() + r.next()) / 3;
  return min + (max - min) * t ** skew;
}

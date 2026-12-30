import { rng } from "../rng";
import type { Collection, Trait } from "../types";

/**
 * Rarity for a set we only hold a sample of.
 *
 * Deliberately free of any dependency on the catalogue: the catalogue calls
 * `rankIn` while it is still building itself, and a module that reaches back
 * into a half-built one is a module that throws on the wrong import order.
 *
 * `shares` is a tally measured over the real mint — the build writes one for
 * any set too large to download whole. Everything here is a question you can
 * answer from that tally alone: what a plausible item looks like, how
 * surprising a given one is, and where it stands among the whole mint.
 */

type Shares = NonNullable<Collection["traitShares"]>;

export interface Pool {
  name: string;
  values: string[];
  /** Running totals, so one draw is one binary search. */
  edges: number[];
  total: number;
  shares: Record<string, number>;
}

/**
 * Everything derived from a set of measured frequencies, kept against the
 * frequencies themselves. The catalogue needs this during its own build, when
 * there is no collection to ask yet, so nothing here reaches for one.
 */
const DERIVED = new WeakMap<Shares, { pools: Pool[]; ladder: number[] }>();

export function derive(shares: Shares): { pools: Pool[]; ladder: number[] } {
  const cached = DERIVED.get(shares);
  if (cached) return cached;

  const pools: Pool[] = Object.entries(shares).map(([name, values]) => {
    const entries = Object.entries(values);
    const edges: number[] = [];
    let running = 0;
    for (const [, count] of entries) {
      running += count;
      edges.push(running);
    }
    return {
      name,
      values: entries.map(([value]) => value),
      edges,
      total: running,
      shares: Object.fromEntries(entries.map(([v, c]) => [v, c / running])),
    };
  });

  // Five hundred draws, sorted once. Enough to turn "this one adds up to 94"
  // into "roughly the eleven-thousandth rarest", which is the only form of
  // that number anybody can use.
  const ladder: number[] = [];
  for (let i = 0; i < 512; i += 1) {
    ladder.push(score(drawFrom(pools, `fox-sample:${i}`), pools));
  }
  ladder.sort((a, b) => b - a);

  const derived = { pools, ladder };
  DERIVED.set(shares, derived);
  return derived;
}

export function drawFrom(pools: Pool[], seed: string): Trait[] {
  const r = rng(seed);
  return pools.map((pool) => {
    const roll = r.next() * pool.total;
    let lo = 0;
    let hi = pool.edges.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (pool.edges[mid] <= roll) lo = mid + 1;
      else hi = mid;
    }
    return { name: pool.name, value: pool.values[lo] };
  });
}

/** How surprising a fox is: the sum of one-over-frequency across its traits. */
export function score(traits: Trait[], pools: Pool[]): number {
  const byName = new Map(pools.map((p) => [p.name, p.shares]));
  return traits.reduce((sum, t) => {
    const share = byName.get(t.name)?.[String(t.value)] ?? 1;
    return sum + 1 / Math.max(share, 1e-6);
  }, 0);
}

/**
 * Where one item stands in a mint nobody has seen all of.
 *
 * Both the twenty real foxes and the ones made on the way past go through this,
 * which is the only way "the 11,284th rarest of a million" means the same thing
 * on two tiles sitting next to each other.
 */
export function rankIn(traits: Trait[], shares: Shares, supply: number): number {
  const { pools, ladder } = derive(shares);
  const value = score(traits, pools);
  let lo = 0;
  let hi = ladder.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (ladder[mid] > value) lo = mid + 1;
    else hi = mid;
  }
  return Math.min(supply, Math.max(1, Math.round((lo / ladder.length) * supply) || 1));
}

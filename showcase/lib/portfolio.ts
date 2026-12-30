import { collectionBySlug, getCollectible } from "./data/collections";
import { askingPrice, costBasis, trail, BSV_USD } from "./data/market";
import { rng } from "./rng";
import type { Collectible } from "./types";

/**
 * What a holding is worth, and what it cost.
 *
 * Both sides matter: a collection card that shows only a value is a number you
 * cannot act on, whereas a value next to what you paid is the single thing that
 * makes a collection feel like a position rather than a photo album.
 */

export interface Valuation {
  /** Current value in BSV. */
  bsv: number;
  usd: number;
  /** What it cost, in BSV. */
  basis: number;
  /** Gain or loss in BSV. */
  delta: number;
  /** Gain or loss as a fraction of cost. */
  deltaPct: number;
  count: number;
}

export function valueOf(items: Collectible[]): Valuation {
  const bsv = items.reduce((sum, item) => sum + askingPrice(item), 0);
  const basis = items.reduce((sum, item) => sum + costBasis(item), 0);
  const delta = bsv - basis;
  return {
    bsv,
    usd: bsv * BSV_USD,
    basis,
    delta,
    deltaPct: basis > 0 ? delta / basis : 0,
    count: items.length,
  };
}

export function valueOfIds(ids: Iterable<string>): Valuation {
  const items = [...ids].map(getCollectible).filter(Boolean) as Collectible[];
  return valueOf(items);
}

/**
 * A year of the estimate, ending exactly on today's number.
 *
 * The same construction the coin charts use, and for the same reason: built
 * backwards from the figure already on screen, so the chart and the headline
 * can never disagree by a few per cent — which is the kind of detail that
 * makes a whole screen look invented.
 *
 * Gentler than a single asset. A hundred independent estimates average out,
 * so a whole collection does not move eight per cent in a day, and a portfolio
 * line that behaves like one memecoin is a line nobody believes.
 */
export function spotTrail(seed: string, end: number, days = 365): number[] {
  const move = rng(`spotmove:${seed}`).range(-0.016, 0.022);
  return trail({ seed: `spot:${seed}`, end, change: move, days, swing: 0.011 });
}

/** What a window of that series did, first day to last. */
export function overWindow(series: number[]): number {
  const first = series[0];
  return first > 0 ? series[series.length - 1] / first - 1 : 0;
}

/** Owned items of one collection, for a holding card. */
export function ownedIn(slug: string, owned: Set<string>): Collectible[] {
  return collectionBySlug.get(slug)?.items.filter((i) => owned.has(i.id)) ?? [];
}

import {
  collectionBySlug,
  collections,
  collectionSize,
  getCollectible,
} from "./collections";
import { clustered, hashUnit, rng } from "../rng";
import type {
  Collectible,
  Collection,
  Listing,
  MarketStats,
  Offer,
} from "../types";

/**
 * Prices, offers and volume.
 *
 * All of it invented — there is no public order book for these sets, and the
 * screens that matter most in a trading app are the ones that need a full book
 * to say anything. Everything is seeded off stable keys (a collection slug, a
 * collectible's outpoint) so the server and the client agree, and so a card is
 * worth the same on the second visit as the first.
 *
 * The shape is modelled on Twetch Market: prices in BSV with a USD equivalent,
 * offers quoted as a percentage below floor, and collection-wide offers that
 * any holder can sell into.
 */

export const BSV_USD = 18.62;

export const usd = (bsv: number): number => bsv * BSV_USD;

/** The people on the other side of the book. */
export const traders = [
  { name: "Jeynik", handle: "1072" },
  { name: "Geir ✪", handle: "6626" },
  { name: "RSI", handle: "296" },
  { name: "Butters", handle: "952" },
  { name: "CollinCTO", handle: "197" },
  { name: "pxl", handle: "272" },
  { name: "HondaKat", handle: "58330" },
  { name: "max", handle: "283" },
  { name: "no bueno", handle: "11441" },
  { name: "XYZ™", handle: "127" },
  { name: "studious unc", handle: "220158" },
  { name: "Matty", handle: "1550" },
  { name: "sublime", handle: "220519" },
  { name: "thexyzguy", handle: "218006" },
  { name: "META THOMIST", handle: "61891" },
  { name: "Brian", handle: "1565" },
  { name: "m", handle: "916" },
  { name: "Mikey", handle: "279" },
] as const;

/**
 * A set's standing in the market, hand-weighted. Floors on BSV ordinals span
 * three orders of magnitude and a flat random would put a 1,481-piece
 * generative set and a 27-piece hand-drawn one at the same price, which no
 * collector would believe.
 */
const STANDING: Record<string, { floor: number; heat: number }> = {
  "counterfeit-rares": { floor: 2.4, heat: 0.9 },
  // A free mint of a million. The floor is pennies and always was.
  "pixel-foxes": { floor: 0.00042, heat: 0.65 },
};

const STATS = new Map<string, MarketStats>();

export function marketStats(slug: string): MarketStats {
  const cached = STATS.get(slug);
  if (cached) return cached;

  const collection = collectionBySlug.get(slug);
  const standing = STANDING[slug] ?? { floor: 0.05, heat: 0.5 };
  const size = collection ? collectionSize(collection) : 10;
  const r = rng(`market:${slug}`);

  /**
   * A set in the millions does not have a million people trading it. Past ten
   * thousand the part that actually moves grows with the logarithm of the mint
   * rather than with the mint, which is why a free pixel drop can be enormous
   * and still not out-trade twenty-five paintings.
   */
  const active =
    size > 10_000 ? Math.round(10_000 * Math.log10(size / 1_000)) : size;

  const floor = standing.floor;
  const listed = Math.max(1, Math.round(active * r.range(0.18, 0.46)));
  const offers = Math.round(r.range(3, 26) * (0.4 + standing.heat));
  const holders = Math.max(2, Math.round(active * r.range(0.35, 0.8)));
  const sales = Math.round(active * r.range(2.5, 11) * (0.5 + standing.heat));
  const volume = sales * floor * r.range(1.1, 2.4);

  // Thirty days of volume with a weekly rhythm and the odd spike, so the chart
  // reads as a market rather than as noise.
  const history: number[] = [];
  let level = (volume / 30) * r.range(0.6, 1.4);
  for (let day = 0; day < 30; day += 1) {
    const weekly = 1 + Math.sin((day / 7) * Math.PI * 2) * 0.22;
    const drift = r.range(0.82, 1.2);
    const spike = r.chance(0.08 * (0.4 + standing.heat)) ? r.range(1.8, 3.6) : 1;
    level = level * 0.72 + (volume / 30) * drift * weekly * spike * 0.28;
    history.push(Math.max(0, level));
  }

  const stats: MarketStats = {
    floor,
    topOffer: floor * r.range(0.3, 0.78),
    listed,
    holders,
    offers,
    volume,
    sales,
    change24h: r.range(-0.24, 0.38) * (0.4 + standing.heat),
    history,
  };
  STATS.set(slug, stats);
  return stats;
}

/**
 * What one item asks, relative to its set's floor.
 *
 * Rank drives it: the rarest piece in a set carries a real multiple, the middle
 * of the pack sits just above floor, and a handful of items sit *at* floor so
 * the number on the collection card is one you can actually go and click.
 */
export function askingPrice(item: Collectible): number {
  const collection = collectionBySlug.get(item.collection);
  const size = collection ? collectionSize(collection) : 1;
  const { floor } = marketStats(item.collection);
  const r = rng(`ask:${item.id}`);

  const percentile = 1 - (item.rank - 1) / Math.max(1, size - 1);
  // A steep curve: the top few per cent of a set is where all the money is.
  const multiple = 1 + percentile ** 3.1 * 11 + percentile * 0.5;
  const jitter = r.range(0.9, 1.22);
  const atFloor = item.rank > size * 0.72 && r.chance(0.35);

  return atFloor ? floor : floor * multiple * jitter;
}

/**
 * What a listing asks, as opposed to what the item is worth.
 *
 * Sellers are not valuers. Some want out and undercut, most sit near the
 * estimate, a few are chancing it — and without that spread a marketplace has
 * nothing in it to find. Every row would read "at estimate" and the screen
 * would be a price list rather than somewhere to hunt.
 *
 * Skewed towards the cheap side, because a motivated seller discounts further
 * than a hopeful one marks up, and never below the set's floor, which is the
 * one number the rest of the market is quoted against.
 */
export function listingPrice(item: Collectible): number {
  const r = rng(`listprice:${item.id}`);
  const { floor } = marketStats(item.collection);
  const price = Math.max(floor, askingPrice(item) * clustered(r, 0.72, 1.22, 0.95));
  return Math.round(price * 1e8) / 1e8;
}

/**
 * Who is selling this one, when somebody is.
 *
 * Drawn from the same seed and in the same order as `listingsFor`, so the name
 * on the item page is the name on the marketplace row.
 */
export function listingSeller(item: Collectible): string | undefined {
  if (!isListed(item)) return undefined;
  return rng(`listing:${item.id}`).pick(traders).name;
}

/** Is this one on sale right now? Stable, and consistent with `listed`. */
export function isListed(item: Collectible): boolean {
  const collection = collectionBySlug.get(item.collection);
  if (!collection) return false;
  const { listed } = marketStats(item.collection);
  return hashUnit(`listed:${item.id}`) < listed / collectionSize(collection);
}

/** Somebody else got there first. */
export interface Snipe {
  by: string;
  handle: string;
  /** What it went for. */
  price: number;
  /** How long ago, in hours. */
  hours: number;
  at: string;
}

/**
 * Taken while you were not looking.
 *
 * The thing a collector actually feels about a marketplace is not that it has
 * stock, it is that the good stuff goes in minutes to somebody who was awake.
 * A feed that only shows what is still for sale hides that entirely, and hides
 * the reason to put a ceiling on a want.
 *
 * Only ever says so about something that is not currently listed, so nothing
 * is for sale and gone at the same time. Recent by construction: a sale from
 * three months ago is history, not a near miss.
 */
export function sniped(item: Collectible): Snipe | undefined {
  if (isListed(item)) return undefined;
  if (hashUnit(`sniped:${item.id}`) > 0.14) return undefined;
  const r = rng(`snipe:${item.id}`);
  const trader = r.pick(traders);
  const hours = r.range(0.3, 70);
  return {
    by: trader.name,
    handle: trader.handle,
    price: askingPrice(item) * clustered(r, 0.9, 1.4, 1.02),
    hours,
    at: daysAgo(hours / 24),
  };
}

/**
 * A run of days ending exactly where the number on screen does.
 *
 * Named `trail` rather than `history` because `history` is a global in the
 * browser, and a module that forgets to import it gets `window.history` with
 * no error until it is called.
 *
 * Built backwards from today so the chart and the headline can never disagree
 * — forwards from a guessed start, the last point lands wherever the random
 * walk left it and the two numbers are different by a few per cent, which is
 * the kind of detail that makes a whole screen look fabricated.
 */
export function trail({
  seed,
  end,
  change,
  days = 90,
  swing = 0.035,
}: {
  seed: string;
  /** Today's value. The series finishes here. */
  end: number;
  /** The last day's move, which the run has to be consistent with. */
  change: number;
  days?: number;
  /** How far a single day can move, as a share.  */
  swing?: number;
}): number[] {
  const r = rng(`history:${seed}`);
  const out = new Array<number>(days);
  out[days - 1] = end;
  out[days - 2] = end / (1 + change);
  // A gentle pull back towards where it started keeps a long walk from
  // wandering off to zero or to ten times the price it is supposed to be near.
  for (let i = days - 3; i >= 0; i -= 1) {
    const drift = 1 + r.range(-swing, swing);
    const pull = 1 + (out[i + 1] > end * 1.6 ? 0.02 : out[i + 1] < end * 0.5 ? -0.02 : 0);
    out[i] = Math.max(end * 0.04, (out[i + 1] / drift) * pull);
  }
  return out;
}

/** What the owner paid, for the portfolio's profit-and-loss column. */
export function costBasis(item: Collectible): number {
  const r = rng(`basis:${item.id}`);
  // Most holdings are up — these sets have appreciated — but not all of them.
  return askingPrice(item) * clustered(r, 0.35, 1.35, 0.85);
}

export function listingsFor(slug: string): Listing[] {
  const collection = collectionBySlug.get(slug);
  if (!collection) return [];
  return collection.items
    .filter(isListed)
    .map((item) => {
      const r = rng(`listing:${item.id}`);
      return {
        id: `l_${item.id}`,
        collectibleId: item.id,
        price: listingPrice(item),
        seller: r.pick(traders).name,
        listedAt: daysAgo(r.range(0, 26)),
      };
    })
    .sort((a, b) => a.price - b.price);
}

/**
 * Collection-wide offers — bids for *any* item in the set, which is the thing
 * a holder can sell into instantly. Quoted against the floor, deepest discount
 * last, because that is the order the reference app ranks them in.
 */
export function collectionOffers(slug: string): Offer[] {
  const { floor } = marketStats(slug);
  const r = rng(`offers:${slug}`);
  const count = r.int(1, 9);
  return Array.from({ length: count }, (_, i) => {
    const trader = traders[(r.int(0, traders.length - 1) + i) % traders.length];
    const price = floor * clustered(r, 0.12, 0.84, 0.9);
    return {
      id: `o_${slug}_${i}`,
      scope: "collection" as const,
      collection: slug,
      price,
      from: trader.name,
      fromHandle: trader.handle,
      madeAt: daysAgo(r.range(0, 9)),
      youOwn: 0,
      vsFloor: price / floor - 1,
    };
  }).sort((a, b) => b.price - a.price);
}

/**
 * What people have bid on one specific card.
 *
 * Skewed under the estimate, because most offers are somebody trying it on —
 * but with a tail over it, because a collector one card from finishing a set
 * will pay more than the book says and that is the single most interesting
 * thing that can happen to a holder.
 *
 * The tail matters more than it looks. Capped below the estimate, no offer
 * anywhere in the app could ever be worth taking, every "vs estimate" column
 * read negative, and the screen that exists to help somebody sell had nothing
 * on it but lowballs.
 */
export function itemOffers(id: string): Offer[] {
  const item = getCollectible(id);
  if (!item) return [];
  const ask = askingPrice(item);
  const r = rng(`itemoffers:${id}`);
  const count = r.chance(0.45) ? r.int(1, 4) : 0;
  const { floor } = marketStats(item.collection);
  return Array.from({ length: count }, (_, i) => {
    const trader = r.pick(traders);
    const price = ask * clustered(r, 0.36, 1.18, 0.84);
    return {
      id: `oi_${id}_${i}`,
      scope: "item" as const,
      collectibleId: id,
      collection: item.collection,
      price,
      from: trader.name,
      fromHandle: trader.handle,
      madeAt: daysAgo(r.range(0, 6)),
      youOwn: 1,
      vsFloor: price / floor - 1,
    };
  }).sort((a, b) => b.price - a.price);
}

/** Collections ranked the way a market tab ranks them. */
export function trending(): { collection: Collection; stats: MarketStats }[] {
  return collections
    .map((collection) => ({ collection, stats: marketStats(collection.slug) }))
    .sort((a, b) => b.stats.volume - a.stats.volume);
}

export function marketTotals() {
  const all = collections.map((c) => marketStats(c.slug));
  return {
    volume: all.reduce((s, m) => s + m.volume, 0),
    sales: all.reduce((s, m) => s + m.sales, 0),
    collections: collections.length,
    offers: all.reduce((s, m) => s + m.offers, 0),
    items: collections.reduce((s, c) => s + collectionSize(c), 0),
    change24h:
      all.reduce((s, m) => s + m.change24h * m.volume, 0) /
      Math.max(1, all.reduce((s, m) => s + m.volume, 0)),
  };
}

/** ISO timestamp `n` days before now, rounded to the minute for stable SSR. */
export function daysAgo(n: number): string {
  const ms = Date.UTC(2026, 9, 14, 9, 0, 0) - n * 86_400_000;
  return new Date(Math.round(ms / 60_000) * 60_000).toISOString();
}

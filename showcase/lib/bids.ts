import { getCollectible, getCollection } from "./data/collections";
import { askingPrice, costBasis, itemOffers } from "./data/market";
import type { Collectible, Offer } from "./types";

/**
 * What people are offering for things you already hold.
 *
 * The mirror of `lib/standing.ts`. That one answers "what would I pay for a
 * thing I want"; this one answers "what will somebody pay me for a thing I
 * have", and until now the app only had an opinion about the first. A wallet
 * that is very good at helping you buy and quiet about helping you sell is
 * only half a market — and selling is the half where money comes back.
 *
 * Measured against the item's own estimate, never the set's floor. A floor
 * prices the cheapest thing in a set; held up against a rare card it reports
 * that any offer at all is a windfall, which is the one mistake that would
 * make this whole screen lie.
 *
 * The polarity is the opposite of the buying side, and that is the point. On a
 * want list, under the estimate is the good news. Here, over it is.
 */

export interface Bid {
  offer: Offer;
  item: Collectible;
  /** What the book says it is worth. */
  estimate: number;
  /** The offer as a share of that: positive is over. */
  vs: number;
  /** What it cost you. */
  basis: number;
  /** What you would clear against what you paid. */
  gain: number;
}

/** Within a whisker of the estimate counts as at it. */
const AT = 0.015;

/** Close enough to the estimate to be worth a decision rather than a shrug. */
const WORTH = -0.08;

/**
 * The best live offer on each thing in the deck, dearest first.
 *
 * One row per collectible rather than one per offer: three people bidding on
 * the same card is one decision, and the only number that matters in it is the
 * best one. The rest are on the card's own page.
 */
export function bidsOn(ownedIds: Iterable<string>): Bid[] {
  const out: Bid[] = [];
  for (const id of ownedIds) {
    const item = getCollectible(id);
    if (!item) continue;
    const best = itemOffers(id)[0];
    if (!best) continue;
    const estimate = askingPrice(item);
    const basis = costBasis(item);
    out.push({
      offer: best,
      item,
      estimate,
      vs: estimate > 0 ? best.price / estimate - 1 : 0,
      basis,
      gain: best.price - basis,
    });
  }
  return out.sort((a, b) => b.offer.price - a.offer.price);
}

/** Offers near or above what the thing is reckoned to be worth. */
export function worthTaking(bids: Bid[]): Bid[] {
  return bids.filter((b) => b.vs >= WORTH);
}

/** Everything somebody has put on the table, added up. */
export function bidTotal(bids: Bid[]): number {
  return bids.reduce((sum, b) => sum + b.offer.price, 0);
}

/** How an offer sits against the estimate, in words rather than a sign. */
export function versus(bid: Bid): { text: string; tone: "good" | "flat" | "soft" } {
  if (Math.abs(bid.vs) < AT) return { text: "At estimate", tone: "flat" };
  const pct = `${Math.round(Math.abs(bid.vs) * 100)}%`;
  return bid.vs > 0
    ? { text: `${pct} over estimate`, tone: "good" }
    : { text: `${pct} under estimate`, tone: "soft" };
}

/** The set a bid is against, for a row that has to say which one. */
export function setOf(bid: Bid): string {
  return getCollection(bid.item.collection)?.name ?? bid.item.collection;
}

import { collectionBySlug, getCollectible, getCollection } from "./data/collections";
import {
  collectionOffers,
  isListed,
  itemOffers,
  listingPrice,
  listingSeller,
} from "./data/market";
import type { Collectible, Collection } from "./types";

/**
 * A want list that acts while you are not looking.
 *
 * A want list on its own is a notepad. It waits for somebody on the other side
 * to coincide with it, and the collector's actual complaint is never "nobody
 * matched me" — it is "it listed at two in the morning and I missed it".
 *
 * A ceiling is what turns the list into an instruction. Once the app knows the
 * most you would pay it can do the three things that follow on their own: say
 * the moment something lands at or under it, hold a bid there so you do not
 * have to be awake, and take a whole set as one instruction rather than
 * fifteen — "finish Champions under 4 BSV" is a sentence somebody would
 * actually say, and it is one row rather than every gap in the set.
 *
 * The per-set form is the important one. Nobody writes fifteen ceilings. They
 * have a number for the set and a shrug about which card closes it.
 */

export interface Standing {
  id: string;
  /** A single card, or every gap in a set. */
  kind: "item" | "set";
  /** A collectible id, or a collection slug. */
  target: string;
  /** The most you will pay, per card, in BSV. */
  ceiling: number;
  /** Hold a bid at the ceiling, rather than only watching for one. */
  bid: boolean;
  at: string;
}

/** A listing that answers a standing want. */
export interface Catch {
  standing: Standing;
  item: Collectible;
  price: number;
  seller?: string;
  /** How far under the ceiling it came in, as a share of the ceiling. */
  under: number;
}

/** What a standing want is pointed at, for a row that has to draw it. */
export function subjectOf(
  standing: Standing,
): { item?: Collectible; collection?: Collection; name: string } {
  if (standing.kind === "item") {
    const item = getCollectible(standing.target);
    return {
      item,
      collection: item ? getCollection(item.collection) : undefined,
      name: item?.shortName ?? "Gone",
    };
  }
  const collection = getCollection(standing.target);
  return { collection, name: collection?.name ?? standing.target };
}

/**
 * Everything a standing want is watching that is on the market right now.
 *
 * Gaps only. A set instruction that keeps offering you the card you already
 * hold is one somebody turns off on the second day.
 */
export function watching(standing: Standing, owned: Set<string>): Collectible[] {
  if (standing.kind === "item") {
    const item = getCollectible(standing.target);
    return item && !owned.has(item.id) ? [item] : [];
  }
  const collection = collectionBySlug.get(standing.target);
  if (!collection) return [];
  return collection.items.filter((item) => !owned.has(item.id));
}

/** The listings that are at or under the ceiling, cheapest first. */
export function caught(list: Standing[], owned: Set<string>): Catch[] {
  const hits: Catch[] = [];
  for (const standing of list) {
    for (const item of watching(standing, owned)) {
      if (!isListed(item)) continue;
      const price = listingPrice(item);
      if (price > standing.ceiling) continue;
      hits.push({
        standing,
        item,
        price,
        seller: listingSeller(item),
        under: (standing.ceiling - price) / standing.ceiling,
      });
    }
  }
  return hits.sort((a, b) => a.price - b.price);
}

/**
 * What a set instruction would cost to finish at the ceiling.
 *
 * The worst case rather than the asking prices: a ceiling is a promise about
 * the most, and somebody about to switch a standing bid on wants to know the
 * most before they do it, not the pleasant number.
 */
export function exposure(standing: Standing, owned: Set<string>): number {
  return watching(standing, owned).length * standing.ceiling;
}

/** The line a row says about itself. */
export function describe(standing: Standing, owned: Set<string>): string {
  const gaps = watching(standing, owned).length;
  if (standing.kind === "item") return standing.bid ? "Bid standing" : "Watching";
  return `${gaps} ${gaps === 1 ? "gap" : "gaps"} · ${standing.bid ? "bid standing" : "watching"}`;
}

/**
 * Where a standing bid sits in the queue it is standing in.
 *
 * A ceiling on its own is a number with no context: "held at 4 BSV" tells you
 * what you are willing to pay and nothing about whether it will ever be
 * enough. Somebody outbid by a tenth of a BSV and somebody outbid by half the
 * market look identical, and both just see a bid that never fills.
 *
 * So: how many standing bids are above yours, and what the best one is. A bid
 * is a queue, and a queue you cannot see is a queue you assume you are at the
 * front of.
 */
export interface Rank {
  /** Bids ahead of yours. Zero means you are the one to beat. */
  above: number;
  /** The highest bid in the book, which may be yours. */
  best: number;
  /** How many are standing here at all. */
  total: number;
}

export function rankOf(standing: Standing): Rank | null {
  const book = (
    standing.kind === "set"
      ? collectionOffers(standing.target)
      : itemOffers(standing.target)
  ).map((o) => o.price);
  if (!book.length) return null;
  const above = book.filter((p) => p > standing.ceiling).length;
  return { above, best: Math.max(...book, standing.ceiling), total: book.length };
}

/** The queue in a phrase, from the point of view of the person in it. */
export function describeRank(rank: Rank, ceiling: number): string {
  if (rank.above === 0) return "Best standing bid here";
  const gap = rank.best / ceiling - 1;
  const by =
    gap < 0.05 ? "just over" : `${Math.round(gap * 100)}% over`;
  return `${rank.above} ${rank.above === 1 ? "bid" : "bids"} above, best ${by} yours`;
}

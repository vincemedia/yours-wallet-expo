import { rng } from "./rng";
import type { Collectible } from "./types";

/**
 * A collectible that is also a receipt for an object.
 *
 * The Cozy Hoodies are the first thing in this catalogue where the chain
 * stands for something you can put on: nine hundred and ninety-nine hoodies
 * that exist, one inscription each, and a holder can have theirs posted. Doing
 * it is final — the garment is made and sent, and the collectible says so from
 * then on, which is the whole point. A redeemed one is still yours, still
 * tradeable and still the same picture; what has gone is the claim.
 *
 * Modelled on the real thing. Twetch's own redemption record is
 * `{ claimedAt, collection, number, redeemed, redeemedSizes }`, and a size is
 * an array there because an item can stand for more than one garment. One is
 * all this prototype offers, so the array has one in it and the shape still
 * matches.
 */

export interface Redemption {
  /** Which size was asked for. */
  size: string;
  /** ISO, when the claim went in. */
  at: string;
  /** Who it was posted to, as they typed it. */
  to: string;
  /** True when this app did it rather than the chain having said so. */
  mine?: boolean;
}

/**
 * Hoodies somebody else already claimed.
 *
 * Seeded on the item so the set reads like a set — a third of them spoken for,
 * which is what a drop six months old looks like — and stable, so a hoodie
 * that was redeemed yesterday is redeemed today. A claim somebody else made is
 * no less binding for being somebody else's: the picture is still for sale,
 * and the garment is already on a shelf in Rotterdam.
 */
export function seededRedemption(item: Collectible): Redemption | null {
  if (!item.physical) return null;
  const r = rng(`redeemed:${item.id}`);
  if (!r.chance(0.32)) return null;
  const days = r.int(12, 240);
  return {
    size: r.pick(item.physical.sizes),
    at: new Date(Date.now() - days * 86_400_000).toISOString(),
    to: "a previous holder",
  };
}

/** Whether this one can still be claimed, by anybody. */
export const isClaimable = (item: Collectible, claimed: Redemption | null) =>
  Boolean(item.physical) && !claimed;

/**
 * What the record says, in one line.
 *
 * Their own page prints "Redemption records checked 10/09/2026" under the
 * state, which is the right instinct: a claim is a fact about a database at a
 * moment, and a page that asserts it timelessly is a page that will be wrong
 * one day without noticing.
 */
export function checkedLine(when: Date = new Date()): string {
  return `Redemption records checked ${when.toISOString().slice(0, 10)}.`;
}

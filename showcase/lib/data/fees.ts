import { getCollection } from "./collections";
import { BSV_USD } from "./market";

/**
 * What a trade actually costs, and what the seller actually gets.
 *
 * A marketplace that shows one number on the button and a different one on the
 * receipt is the fastest way to lose someone's trust, so every sheet in the app
 * quotes the same breakdown from here. Royalties come off the seller's side,
 * which is the convention on 1Sat and the one the collections themselves encode.
 */

/** BSV fees are famously under a cent; a flat figure is honest enough here. */
export const NETWORK_FEE = 0.0000042;

/** Marketplace cut, taken from the seller. */
export const MARKET_FEE_RATE = 0.01;

/**
 * The penny.
 *
 * A cent on every transaction, on by default and switchable off in settings
 * with no argument and no second sheet. It is deliberately a tip rather than a
 * fee: it never changes with the size of the trade, it is a line in every
 * breakdown rather than a footnote, and the word for it is "chip in" because
 * that is what it is. A cent nobody can find is a cent nobody agreed to.
 */
export const TIP_USD = 0.01;
export const TIP_BSV = TIP_USD / BSV_USD;

/** Falls back to the 3% most of these sets were minted with. */
export function royaltyRate(collectionSlug: string): number {
  const raw = getCollection(collectionSlug)?.royalties;
  if (!raw) return 0.03;
  try {
    const parsed = JSON.parse(raw) as { percentage?: string }[];
    const pct = Number(parsed?.[0]?.percentage);
    return Number.isFinite(pct) ? pct : 0.03;
  } catch {
    return 0.03;
  }
}

export interface Breakdown {
  price: number;
  networkFee: number;
  royalty: number;
  royaltyRate: number;
  marketFee: number;
  /** The cent, where this deck is chipping in. */
  tip: number;
  /** What leaves the buyer's wallet. */
  total: number;
  /** What lands in the seller's. */
  proceeds: number;
}

export function quote(
  price: number,
  collectionSlug: string,
  /** Whether this deck chips in the cent. Defaults to on, as the setting does. */
  tipping = true,
): Breakdown {
  const rate = royaltyRate(collectionSlug);
  const royalty = price * rate;
  const marketFee = price * MARKET_FEE_RATE;
  const tip = tipping ? TIP_BSV : 0;
  return {
    price,
    networkFee: NETWORK_FEE,
    royalty,
    royaltyRate: rate,
    marketFee,
    tip,
    total: price + NETWORK_FEE + tip,
    proceeds: price - royalty - marketFee - NETWORK_FEE,
  };
}

/** The one row every breakdown in the app adds, or does not. */
export function tipRow(tip: number) {
  return {
    label: "Chip in to the team",
    hint: "1¢",
    value: -tip,
    display: "1¢",
    muted: true,
  };
}

import { collections } from "./collections";
import { BSV_USD } from "./market";
import type { Collection } from "../types";

/**
 * Advertising space, sold by the app that shows it.
 *
 * Explore has two places a set can be put in front of people: the card at the
 * top of the rail, and a story in the row under it. Both have always been
 * editorial — a hand-picked list in a data file. This makes them rentable, and
 * rentable by anybody, from inside the app.
 *
 * Three rules, because the alternative is a feed nobody trusts:
 *
 *   it says so            A rented slot is labelled Sponsored, in the same
 *                         place, at the same size, every time.
 *   it is still a set     You can only promote something that exists in the
 *                         catalogue. No external links, no images somebody
 *                         uploaded, nothing that can be a different thing than
 *                         it looks like.
 *   it does not displace  Sponsored slots are added to the editorial ones
 *                         rather than replacing them, and never take the whole
 *                         rail.
 *
 * Priced by the day and by position, which is the only honest way to sell
 * attention: the featured card is seen by everybody who opens the tab, and a
 * story is seen by everybody who scrolls once.
 */

export type SlotKind = "featured" | "story";

export interface SlotSpec {
  kind: SlotKind;
  name: string;
  blurb: string;
  /** USD per day. */
  daily: number;
  /** How many of this slot are for sale at once. */
  capacity: number;
}

export const SLOTS: Record<SlotKind, SlotSpec> = {
  featured: {
    kind: "featured",
    name: "Featured card",
    blurb: "The rail at the top of Explore. First thing anybody sees.",
    daily: 12,
    capacity: 2,
  },
  story: {
    kind: "story",
    name: "Story",
    blurb: "A card in the editorial row, with a headline you write.",
    daily: 4,
    capacity: 3,
  },
};

export const DURATIONS = [
  { days: 1, label: "A day" },
  { days: 7, label: "A week" },
  { days: 30, label: "A month" },
] as const;

/** A week is six days' money, a month is twenty-four. */
export function priceOf(kind: SlotKind, days: number): number {
  const daily = SLOTS[kind].daily;
  if (days >= 30) return Math.round(daily * 24 * 100) / 100;
  if (days >= 7) return Math.round(daily * 6 * 100) / 100;
  return Math.round(daily * days * 100) / 100;
}

export const priceInBsv = (usdAmount: number) => usdAmount / BSV_USD;

/** A slot somebody has taken. */
export interface Sponsorship {
  id: string;
  kind: SlotKind;
  /** The set being promoted. Always one of ours; see the rules above. */
  collection: string;
  /** Written by the buyer, for a story. */
  headline?: string;
  /** Who paid, for the record. */
  by: string;
  /** ISO, when it was bought. */
  since: string;
  days: number;
  usd: number;
}

/** Still running, by the clock. */
export function isLive(s: Sponsorship, now = Date.now()): boolean {
  return new Date(s.since).getTime() + s.days * 86_400_000 > now;
}

/** Days left, rounded up, so the last hours still read as a day. */
export function daysLeft(s: Sponsorship, now = Date.now()): number {
  const ms = new Date(s.since).getTime() + s.days * 86_400_000 - now;
  return Math.max(0, Math.ceil(ms / 86_400_000));
}

/** What is left to sell of a slot right now. */
export function roomIn(kind: SlotKind, taken: Sponsorship[]): number {
  return Math.max(
    0,
    SLOTS[kind].capacity - taken.filter((s) => s.kind === kind && isLive(s)).length,
  );
}

/**
 * What a deck can promote.
 *
 * The sets it actually holds something from. Promoting a set you have never
 * touched is how a sponsorship system turns into a spam system, and the rule
 * costs nothing to anybody with a real reason to buy a slot.
 */
export function promotable(ownedCollections: Set<string>): Collection[] {
  return collections.filter((c) => ownedCollections.has(c.slug));
}

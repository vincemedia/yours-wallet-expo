import { accounts } from "./accounts";
import {
  collectionBySlug,
  collections,
  getCollectible,
} from "./collections";
import { askingPrice, traders } from "./market";
import { personaFor } from "./personas";
import { wantsOf } from "./wants";
import { rng } from "../rng";
import type { Collectible, Collection } from "../types";

/**
 * The other collectors, as a thing you can act on.
 *
 * Every other screen in this app treats the eighteen traders as names on a
 * row: a seller here, a counterparty there, a line of provenance. They have
 * holdings, they have want lists, and between any two of those there is either
 * a trade or there is not — which is the only question a social tab in a
 * collecting app is actually for.
 *
 * So nothing here is a follower count. A match is two lists overlapping in
 * both directions, a suggestion is the same overlap with nobody following
 * anybody yet, and the feed is what those people did to their own collections.
 * All of it seeded off handles so the same person did the same thing on the
 * server and in the browser.
 */

/* ------------------------------------------------------------------ matches */

export interface Match {
  name: string;
  handle: string;
  /** What you hold that they are after. */
  theyWant: Collectible[];
  /** What they hold that you are after. */
  youWant: Collectible[];
}

/** How good a match is: the short side, because a swap needs both halves. */
function weight(m: Match): number {
  return Math.min(m.theyWant.length, m.youWant.length) * 10 +
    m.theyWant.length + m.youWant.length;
}

function matchWith(
  trader: { name: string; handle: string },
  ownedIds: Set<string>,
  wantedIds: Set<string>,
): Match | null {
  const who = personaFor(trader.handle);
  if (!who) return null;
  const theirs = new Set(who.owns);
  const theyWant = wantsOf(trader.handle)
    .filter((id) => ownedIds.has(id))
    .map(getCollectible)
    .filter(Boolean) as Collectible[];
  const youWant = [...wantedIds]
    .filter((id) => theirs.has(id))
    .map(getCollectible)
    .filter(Boolean) as Collectible[];
  if (!theyWant.length && !youWant.length) return null;
  return { name: trader.name, handle: trader.handle, theyWant, youWant };
}

/**
 * Swaps that already exist, in the sense that both sides have said what they
 * are after. Only the two-sided ones: an offer where you give and get nothing
 * is a sale, and the app has a screen for that.
 */
export function matchesFor(
  ownedIds: Set<string>,
  wantedIds: Set<string>,
): Match[] {
  return traders
    .map((t) => matchWith(t, ownedIds, wantedIds))
    .filter((m): m is Match => Boolean(m))
    .filter((m) => m.theyWant.length > 0 && m.youWant.length > 0)
    .sort((a, b) => weight(b) - weight(a));
}

/**
 * People worth following, which in a collecting app means people you can
 * trade with. One-sided overlap counts here — somebody holding four things
 * you are chasing is worth knowing about even before you have anything they
 * want.
 */
export function suggestions(
  ownedIds: Set<string>,
  wantedIds: Set<string>,
  following: string[],
): Match[] {
  const already = new Set(following);
  return traders
    .filter((t) => !already.has(t.handle))
    .map((t) => matchWith(t, ownedIds, wantedIds))
    .filter((m): m is Match => Boolean(m))
    .sort((a, b) => weight(b) - weight(a));
}

/* --------------------------------------------------------------------- feed */

export type MoveKind = "bought" | "listed" | "opened" | "finished" | "wants";

export interface Move {
  id: string;
  name: string;
  handle: string;
  kind: MoveKind;
  item?: Collectible;
  collection?: Collection;
  price?: number;
  /** Hours ago, so a feed can be ordered without pretending to a clock. */
  ago: number;
}

const MOVES = new Map<string, Move[]>();

/** What one collector has been up to. Seeded off their own holdings. */
function movesOf(handle: string, name: string): Move[] {
  const cached = MOVES.get(handle);
  if (cached) return cached;

  const who = personaFor(handle);
  const out: Move[] = [];
  if (!who) return out;

  const r = rng(`moves:${handle}`);
  const held = who.owns.map(getCollectible).filter(Boolean) as Collectible[];
  const wants = wantsOf(handle).map(getCollectible).filter(Boolean) as Collectible[];

  // Which sets they are deepest into, which is what they would be finishing.
  const depth = new Map<string, number>();
  for (const item of held) {
    depth.set(item.collection, (depth.get(item.collection) ?? 0) + 1);
  }
  const deepest = [...depth.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];

  const n = r.int(1, 3);
  for (let i = 0; i < n; i += 1) {
    const roll = r.next();
    const ago = r.int(1, 70) + i;
    const id = `mv_${handle}_${i}`;
    if (roll < 0.34 && held.length) {
      const item = held[r.int(0, held.length - 1)];
      out.push({ id, name, handle, kind: "bought", item, price: askingPrice(item), ago });
    } else if (roll < 0.58 && held.length) {
      const item = held[r.int(0, held.length - 1)];
      out.push({ id, name, handle, kind: "listed", item, price: askingPrice(item), ago });
    } else if (roll < 0.74 && wants.length) {
      const item = wants[r.int(0, wants.length - 1)];
      out.push({ id, name, handle, kind: "wants", item, ago });
    } else if (roll < 0.88 && deepest) {
      const collection = collectionBySlug.get(deepest);
      if (collection) out.push({ id, name, handle, kind: "finished", collection, ago });
    } else if (held.length) {
      const item = held[r.int(0, held.length - 1)];
      out.push({ id, name, handle, kind: "opened", item, ago });
    }
  }

  MOVES.set(handle, out);
  return out;
}

/** The feed, newest first. */
export function feedOf(handles: string[]): Move[] {
  const names = new Map<string, string>(
    traders.map((t) => [t.handle as string, t.name]),
  );
  return handles
    .flatMap((h) => movesOf(h, names.get(h) ?? h))
    .sort((a, b) => a.ago - b.ago);
}

/** Who did something lately, whether or not you follow them. */
export function activeNow(): Move[] {
  const seen = new Set<string>();
  return feedOf(traders.map((t) => t.handle)).filter((m) => {
    if (seen.has(m.handle)) return false;
    seen.add(m.handle);
    return true;
  });
}

/* ---------------------------------------------------------------- followers */

const FOLLOWERS = new Map<string, string[]>();

/**
 * Who follows a given handle.
 *
 * Seeded, and deliberately not symmetrical: a graph where everybody who
 * follows you is somebody you follow is not a graph, it is a list.
 */
export function followersOf(handle: string): string[] {
  const cached = FOLLOWERS.get(handle);
  if (cached) return cached;
  const r = rng(`followers:${handle}`);
  const out = traders
    .map((t) => t.handle)
    .filter((h) => h !== handle && r.next() < 0.42);
  FOLLOWERS.set(handle, out);
  return out;
}

/* ------------------------------------------------------------------ holders */

export interface Holder {
  name: string;
  handle: string;
  /** How many of the set they hold. */
  count: number;
}

/**
 * The deepest collections of one set.
 *
 * The other way into the graph: you do not know who to follow, but you know
 * which set you are trying to finish, and the people furthest into it are the
 * people who will have spares.
 */
export function holdersOf(slug: string): Holder[] {
  const collection = collectionBySlug.get(slug);
  if (!collection) return [];
  const ids = new Set(collection.items.map((i) => i.id));

  const out: Holder[] = [];
  for (const trader of traders) {
    const who = personaFor(trader.handle);
    if (!who) continue;
    const count = who.owns.filter((id) => ids.has(id)).length;
    if (count) out.push({ name: trader.name, handle: trader.handle, count });
  }
  for (const deck of accounts) {
    const count = deck.owns.filter((id) => ids.has(id)).length;
    if (count) {
      out.push({ name: deck.name, handle: deck.handle.split("@")[0], count });
    }
  }
  return out.sort((a, b) => b.count - a.count);
}

/**
 * The sets worth showing holders for: the ones this deck has started and could
 * plausibly finish. A million foxes has holders too, and none of them matter.
 */
export function startedSets(ownedIds: Set<string>): Collection[] {
  const depth = new Map<string, number>();
  for (const id of ownedIds) {
    const item = getCollectible(id);
    if (item) depth.set(item.collection, (depth.get(item.collection) ?? 0) + 1);
  }
  return collections
    .filter((c) => c.items.length <= 400 && (depth.get(c.slug) ?? 0) > 0)
    .sort((a, b) => (depth.get(b.slug) ?? 0) - (depth.get(a.slug) ?? 0));
}

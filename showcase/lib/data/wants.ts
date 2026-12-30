import { accounts } from "./accounts";
import { collectionBySlug, getCollectible } from "./collections";
import { traders } from "./market";
import { personaFor } from "./personas";
import { rng } from "../rng";
import type { Collectible } from "../types";

/**
 * What everybody else is looking for.
 *
 * A want list is only worth keeping if somebody can act on it, so the other
 * collectors in this prototype keep one too. Theirs is seeded rather than
 * stored: they want the gaps in the sets they already hold most of, which is
 * what anybody wants, and it means a card you own can honestly say how many
 * people are after it.
 *
 * Seeded by handle, so the same person wants the same things on every render
 * and on the server as well as in the browser.
 */

export interface Wanter {
  name: string;
  handle: string;
  /** What they hold that you are missing — the other half of a swap. */
  offering: Collectible[];
}

const WANTS = new Map<string, string[]>();

/** The ids a trader is after. Their own holdings decide it. */
export function wantsOf(handle: string): string[] {
  // Traders are "1072"; your own decks are "flexfolio@yours.org". One list has
  // to answer for both, and `personaFor` wants the bare form.
  const key = handle.split("@")[0];
  const cached = WANTS.get(key);
  if (cached) return cached;

  const who = personaFor(key);
  if (!who) return [];
  const held = new Set(who.owns);
  const r = rng(`wants:${key}`);

  /**
   * The sets they are furthest into are the sets they are trying to finish.
   *
   * Furthest *into*, which is a share rather than a count. Ranking by how many
   * you hold puts a hundred-and-twenty-five-card set at the top on twenty
   * cards and buries the fifteen-card set you are eight through — and the one
   * you are eight through is the one you are actually trying to close.
   */
  const bySet = new Map<string, number>();
  for (const id of who.owns) {
    const item = getCollectible(id);
    if (item) bySet.set(item.collection, (bySet.get(item.collection) ?? 0) + 1);
  }
  const chasing = [...bySet.entries()]
    .map(([slug, held]) => {
      const size = collectionBySlug.get(slug)?.items.length ?? held;
      return { slug, share: size ? held / size : 0, done: held >= size };
    })
    // A finished set is not one anybody is trying to finish, and leaving it in
    // costs a slot: it would rank first on a hundred per cent and contribute
    // no gaps at all.
    .filter((c) => !c.done)
    .sort((a, b) => b.share - a.share)
    .slice(0, 3)
    .map((c) => c.slug);

  const out: string[] = [];
  for (const slug of chasing) {
    const collection = collectionBySlug.get(slug);
    if (!collection) continue;
    // Pixel Foxes is a million; nobody is "finishing" it, and walking it is
    // the one thing this app must never do.
    const pool = collection.items.filter((i) => !held.has(i.id));
    if (!pool.length || pool.length > 400) continue;
    const want = Math.min(pool.length, r.int(2, 5));
    for (let tries = 0; tries < want * 6 && out.length < 12; tries += 1) {
      const pick = pool[r.int(0, pool.length - 1)];
      if (pick && !out.includes(pick.id)) out.push(pick.id);
    }
  }

  WANTS.set(key, out);
  return out;
}

/**
 * Who wants this, and what they are holding that you are missing.
 *
 * Both halves, because "four people want this" is a fact and "four people want
 * this, and one of them holds the card you have been chasing" is a trade.
 */
export function wantersOf(
  collectibleId: string,
  yourMissing: Set<string>,
): Wanter[] {
  const out: Wanter[] = [];
  for (const trader of traders) {
    if (!wantsOf(trader.handle).includes(collectibleId)) continue;
    const who = personaFor(trader.handle);
    if (!who) continue;
    const offering = who.owns
      .filter((id) => yourMissing.has(id))
      .map(getCollectible)
      .filter(Boolean) as Collectible[];
    out.push({ name: trader.name, handle: trader.handle, offering });
  }
  // The ones who can actually trade with you lead.
  return out.sort((a, b) => b.offering.length - a.offering.length);
}

/** Everybody whose want list this deck could fill from what it holds. */
export function matchesFor(ownedIds: Set<string>): Wanter[] {
  const seen = new Set<string>();
  const out: Wanter[] = [];
  for (const trader of traders) {
    if (seen.has(trader.handle)) continue;
    const wants = wantsOf(trader.handle).filter((id) => ownedIds.has(id));
    if (!wants.length) continue;
    seen.add(trader.handle);
    out.push({
      name: trader.name,
      handle: trader.handle,
      offering: wants.map(getCollectible).filter(Boolean) as Collectible[],
    });
  }
  return out;
}

/** Nobody in this prototype is a stranger; the decks want things too. */
export function deckWants(accountId: string): string[] {
  const account = accounts.find((a) => a.id === accountId);
  return account ? wantsOf(account.handle) : [];
}

/**
 * What a deck is short of, bounded.
 *
 * The other half of every swap in the app is "something you are missing", and
 * the honest reading of that is the gaps in the sets you have already started
 * — not the whole catalogue, and emphatically not the million foxes. Sets this
 * deck holds nothing from are not sets it is missing anything from; it has not
 * begun them.
 */
export function missingFor(ownedIds: Set<string>): Set<string> {
  const out = new Set<string>();
  const started = new Set<string>();
  for (const id of ownedIds) {
    const item = getCollectible(id);
    if (item) started.add(item.collection);
  }
  for (const slug of started) {
    const collection = collectionBySlug.get(slug);
    if (!collection || collection.items.length > 400) continue;
    for (const item of collection.items) {
      if (!ownedIds.has(item.id)) out.add(item.id);
    }
  }
  return out;
}

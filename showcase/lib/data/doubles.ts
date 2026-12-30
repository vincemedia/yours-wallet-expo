import { getCollectible } from "./collections";
import { rng } from "../rng";
import type { Collectible } from "../types";

/**
 * The second copy.
 *
 * A collector does not put their only one into a swap pile; they put in the
 * spare. Everything else in this app treats a holding as a set of ids, which
 * cannot say "two of these" — so this does, seeded off the deck and the card,
 * the same way every other fabricated number here is.
 *
 * A 1/1 can never be a double, and that is not a rule invented for tidiness:
 * there is exactly one of it in the world. Printed sets — the ones with a run
 * behind them — are where doubles come from, which is also why they are the
 * sets anybody can realistically finish. The two facts are the same fact.
 */

/** How many of this card the deck is holding. */
export function copiesOf(accountId: string, collectibleId: string): number {
  const item = getCollectible(collectibleId);
  if (!item) return 0;
  // One of one means one.
  if ((item.editions ?? 1) <= 1) return 1;

  const r = rng(`copies:${accountId}:${collectibleId}`);
  const roll = r.next();
  if (roll < 0.52) return 1;
  if (roll < 0.88) return 2;
  return r.int(3, 4);
}

export const isDouble = (accountId: string, collectibleId: string): boolean =>
  copiesOf(accountId, collectibleId) > 1;

/** Everything this deck holds more than one of, dearest first is the caller's job. */
export function doublesOf(
  accountId: string,
  ownedIds: Iterable<string>,
): Collectible[] {
  const out: Collectible[] = [];
  for (const id of ownedIds) {
    if (!isDouble(accountId, id)) continue;
    const item = getCollectible(id);
    if (item) out.push(item);
  }
  return out;
}

/**
 * One spare out of a set, picked for you.
 *
 * The point of choosing a whole collection rather than a card is not wanting
 * to choose, so the pick has to be a pick rather than "the first one in the
 * list" — but it still has to be the same card if you come back, or the screen
 * is lying about what you are about to give away.
 */
export function anyDoubleIn(
  accountId: string,
  slug: string,
  pool: Collectible[],
  nonce = 0,
): Collectible | undefined {
  const inSet = pool.filter((i) => i.collection === slug);
  if (!inSet.length) return undefined;
  const r = rng(`anydouble:${accountId}:${slug}:${nonce}`);
  return inSet[r.int(0, inSet.length - 1)];
}

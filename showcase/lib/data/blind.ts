import { allCollectibles, getCollectible } from "./collections";
import { askingPrice, BSV_USD } from "./market";
import { rng } from "../rng";
import type { Collectible } from "../types";

/**
 * Blind Swap.
 *
 * Put one in, take one out, and nobody knows which — not the person swapping
 * and, in a prototype that invents its own prices, not us either until the
 * draw is made. It is the oldest thing in card collecting: the swap pile at
 * the back of the shop, where the only rule is that you put something in.
 *
 * What makes it a product rather than a slot machine is the band. You cannot
 * put in a common and take out a grail, and you cannot lose a grail to a
 * common either — the draw is from things worth roughly what yours is worth,
 * which is what an honest swap pile does on its own, because nobody accepts
 * the other kind twice.
 */

/** Ten cents of BSV, which is what the swap inscription costs. */
export const SWAP_FEE_USD = 0.1;
export const SWAP_FEE_BSV = SWAP_FEE_USD / BSV_USD;

/** How far either side of your item's value the pile reaches. */
const BAND = { low: 0.55, high: 1.9 };

/**
 * What comes back.
 *
 * Seeded on what went in plus how many swaps you have made, so one item does
 * not always draw the same partner and the result is still the same on a
 * reload. Anything you already hold is out: a swap that hands you a second
 * copy of your own card is the one outcome nobody would call a swap.
 */
export function drawFor(
  given: Collectible,
  owned: Set<string>,
  nonce: number,
): Collectible | undefined {
  const worth = askingPrice(given);
  const open = allCollectibles.filter(
    (item) => item.id !== given.id && !owned.has(item.id),
  );

  /**
   * The band widens rather than collapsing.
   *
   * Somebody who owns a whole set can find the band around one of its cards
   * empty — everything that close is already theirs — and falling straight
   * through to the whole catalogue is how a thirty-BSV card comes back as a
   * dollar. Doubling the reach until something is in it keeps the swap near
   * even when near is further away than usual.
   */
  let from: Collectible[] = [];
  for (let reach = 1; reach <= 8 && !from.length; reach *= 2) {
    from = open.filter((item) => {
      const price = askingPrice(item);
      return (
        price >= (worth * BAND.low) / reach && price <= worth * BAND.high * reach
      );
    });
  }
  if (!from.length) from = open;
  if (!from.length) return undefined;

  return from[rng(`blind:${given.id}:${nonce}`).int(0, from.length - 1)];
}

/** Everything you hold that is worth swapping, best first. */
export function swappable(ownedIds: Iterable<string>): Collectible[] {
  const items: Collectible[] = [];
  for (const id of ownedIds) {
    const item = getCollectible(id);
    if (item) items.push(item);
  }
  return items.sort((a, b) => askingPrice(b) - askingPrice(a));
}

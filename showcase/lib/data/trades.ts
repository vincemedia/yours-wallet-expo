import { arrivals } from "./parcels";
import { accountById } from "./accounts";
import { getCollectible, itemsIn } from "./collections";
import { askingPrice, daysAgo, traders } from "./market";
import { rng } from "../rng";
import type { Trade } from "../types";

/**
 * Swap proposals: their items for yours, with BSV to settle the difference.
 *
 * The thing that makes a trade legible is the balance, so every proposal here
 * is generated to be close but not equal — a real counter-offer, not a gift and
 * not an insult. Lopsided ones exist too, because declining something is part
 * of the flow.
 */

function otherItems(exclude: Set<string>, slug: string, n: number, seed: string): string[] {
  const pool = itemsIn(slug).filter((i) => !exclude.has(i.id));
  if (!pool.length) return [];
  const r = rng(`trade-pool:${seed}`);
  const out: string[] = [];
  for (let i = 0; i < n && pool.length; i += 1) {
    out.push(pool[r.int(0, pool.length - 1)].id);
  }
  return [...new Set(out)];
}

const CACHE = new Map<string, Trade[]>();

export function tradesFor(accountId: string): Trade[] {
  const cached = CACHE.get(accountId);
  if (cached) return cached;
  const account = accountById.get(accountId);
  if (!account || !account.owns.length) {
    CACHE.set(accountId, []);
    return [];
  }

  const unavailable = new Set([...account.owns, ...arrivals[accountId].map(a => a.collectibleId)]);
  const r = rng(`trades:${accountId}`);
  const count = accountId === "flexfolio" ? 5 : accountId === "trading" ? 2 : 1;

  const trades = Array.from({ length: count }, (_, i): Trade => {
    const wantedId = account.owns[r.int(0, account.owns.length - 1)];
    const wanted = getCollectible(wantedId);
    const slug = wanted?.collection ?? "pixel-foxes";
    const theirs = otherItems(unavailable, slug, r.int(1, 3), `${accountId}:${i}`);
    const trader = traders[(r.int(0, traders.length - 1) + i) % traders.length];

    const yoursValue = askingPrice(wanted!);
    const theirsValue = theirs.reduce((s, id) => {
      const item = getCollectible(id);
      return s + (item ? askingPrice(item) : 0);
    }, 0);

    const state = i === 0 ? "incoming" : r.chance(0.55) ? "incoming" : "outgoing";

    return {
      id: `tr_${accountId}_${i}`,
      state,
      counterparty: trader.name,
      counterpartyHandle: trader.handle,
      theirs,
      yours: [wantedId],
      /**
       * The sweetener covers most of the gap, not all of it. Making it exact
       * is the obvious move and the wrong one: every proposal then balances to
       * zero and the one number that decides a trade says nothing. Real offers
       * land a little over or a little under, and declining an unfair one is
       * part of the flow.
       */
      sweetener: Number(((yoursValue - theirsValue) * r.range(0.55, 1.3)).toFixed(4)),
      at: daysAgo(r.range(0, 11)),
      note: r.chance(0.4)
        ? r.pick([
            "Been chasing this one for months.",
            "Happy to add more if it's close.",
            "Last one I need for the set.",
            "No rush. The offer stands.",
          ])
        : undefined,
    };
  });

  CACHE.set(accountId, trades);
  return trades;
}

export function pendingTrades(accountId: string): number {
  return tradesFor(accountId).filter((t) => t.state === "incoming").length;
}

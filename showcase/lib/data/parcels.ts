import { accounts, defaultAccountId } from "./accounts";
import { allCollectibles } from "./collections";
import { daysAgo, traders } from "./market";
import { rng } from "../rng";
import type { ActivityEntry } from "../types";

/**
 * Packs that arrived wrapped and have not been opened.
 *
 * Seeded here rather than in the store because two things need the same
 * answer: the store, which holds which of them are still sealed, and the feed,
 * which has to show them arriving whether or not they have been. History does
 * not disappear when you open a present.
 *
 * Three for the deck somebody would actually be sending things to, one each
 * for the others, drawn from what that deck does not already hold — a present
 * you already own is not a present.
 */

export interface Arrival {
  collectibleId: string;
  at: string;
  from: string;
}

function build(): Record<string, Arrival[]> {
  const out: Record<string, Arrival[]> = {};
  for (const account of accounts) {
    const r = rng(`parcels:${account.id}`);
    const held = new Set(account.owns);
    const pool = allCollectibles.filter((i) => !held.has(i.id));
    const want = account.id === defaultAccountId ? 3 : 1;

    const taken: Arrival[] = [];
    for (let tries = 0; tries < want * 8 && taken.length < want; tries += 1) {
      const pick = pool[r.int(0, pool.length - 1)];
      if (!pick || taken.some((a) => a.collectibleId === pick.id)) continue;
      taken.push({
        collectibleId: pick.id,
        at: daysAgo(r.range(0.1, 9)),
        from: r.pick(traders).name,
      });
    }
    out[account.id] = taken;
  }
  return out;
}

export const arrivals = build();

/** Just the ids, which is all the store needs to know is still sealed. */
export function sealedIds(): Record<string, string[]> {
  return Object.fromEntries(
    Object.entries(arrivals).map(([id, list]) => [
      id,
      list.map((a) => a.collectibleId),
    ]),
  );
}

/** The arrivals as feed rows, sealed or not. */
export function arrivalEvents(accountId: string): ActivityEntry[] {
  return (arrivals[accountId] ?? []).map((a, i) => ({
    id: `parcel_${accountId}_${i}`,
    kind: "receive" as const,
    at: a.at,
    collectibleId: a.collectibleId,
    counterparty: a.from,
    accountId,
  }));
}

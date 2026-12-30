import { accounts } from "./accounts";
import { getCollectible } from "./collections";
import { askingPrice, BSV_USD, daysAgo, traders } from "./market";
import { arrivalEvents } from "./parcels";
import { rng } from "../rng";
import type { ActivityEntry, Account } from "../types";

/**
 * One feed, money and collectibles together.
 *
 * A collector's history is not two histories. Buying a card and the BSV leaving
 * the wallet are the same event, and splitting them across two screens is how
 * every crypto wallet loses the plot of what happened.
 */

function collectibleEvents(account: Account): ActivityEntry[] {
  const r = rng(`activity:${account.id}`);
  return account.owns.flatMap((id, i): ActivityEntry[] => {
    const item = getCollectible(id);
    if (!item) return [];
    // Not everything is worth a line, but most of it is: a feed with four
    // entries in it makes a deck look abandoned, and the thing this screen is
    // for is showing that a deck has been lived in.
    if (!r.chance(0.82)) return [];
    const price = askingPrice(item) * r.range(0.55, 1.1);
    const kind = r.chance(0.68) ? "buy" : r.chance(0.5) ? "mint" : "transfer-in";
    return [
      {
        id: `act_${account.id}_${i}`,
        kind,
        at: daysAgo(r.range(0.2, 120)),
        collectibleId: id,
        amount: kind === "transfer-in" ? undefined : price,
        usd: kind === "transfer-in" ? undefined : price * BSV_USD,
        counterparty: kind === "mint" ? undefined : r.pick(traders).name,
        accountId: account.id,
      },
    ];
  });
}

/**
 * The other half of owning things: what people offered, what you put up, and
 * what went out of the door.
 *
 * Without these a feed is a list of arrivals, and nothing that has ever been
 * wanted by anybody else. Half the interest in a collection is the traffic
 * around it.
 */
function marketEvents(account: Account): ActivityEntry[] {
  const r = rng(`market-events:${account.id}`);
  const pool = account.owns;
  if (!pool.length) return [];
  const count = Math.min(26, Math.max(4, Math.round(pool.length * 0.7)));

  return Array.from({ length: count }, (_, i): ActivityEntry | null => {
    const id = pool[r.int(0, pool.length - 1)];
    const item = getCollectible(id);
    if (!item) return null;
    const ask = askingPrice(item);
    // Offers come in under the estimate, listings go up over it, and a sale
    // lands between the two — which is the shape of every order book there is.
    const kind = r.chance(0.46)
      ? ("offer" as const)
      : r.chance(0.55)
        ? ("listing" as const)
        : r.chance(0.7)
          ? ("sell" as const)
          : ("transfer-out" as const);
    const price =
      kind === "offer"
        ? ask * r.range(0.42, 0.92)
        : kind === "listing"
          ? ask * r.range(1.02, 1.6)
          : ask * r.range(0.9, 1.3);
    return {
      id: `mkt_${account.id}_${i}`,
      kind,
      at: daysAgo(r.range(0.1, 95)),
      collectibleId: id,
      amount: kind === "transfer-out" ? undefined : price,
      usd: kind === "transfer-out" ? undefined : price * BSV_USD,
      counterparty: kind === "listing" ? undefined : r.pick(traders).name,
      accountId: account.id,
    };
  }).filter(Boolean) as ActivityEntry[];
}

function moneyEvents(account: Account): ActivityEntry[] {
  const r = rng(`money:${account.id}`);
  const count = account.id === "watchlist" ? 8 : 24;
  return Array.from({ length: count }, (_, i): ActivityEntry => {
    const asset = r.pick(account.assets);
    const incoming = r.chance(0.45);
    const amount = r.range(0.004, asset.id === "bsv" ? 1.4 : 180);
    return {
      id: `mon_${account.id}_${i}`,
      kind: incoming ? "receive" : "send",
      at: daysAgo(r.range(0, 90)),
      assetId: asset.id,
      amount,
      usd: amount * asset.price,
      counterparty: r.pick(traders).name,
      accountId: account.id,
    };
  });
}

/** Passes get redeemed, and that is the most interesting thing they do. */
function passEvents(account: Account): ActivityEntry[] {
  return account.owns
    .map(getCollectible)
    .filter((i) => i?.status === "redeemed" || i?.status === "expired")
    .map((item, i) => ({
      id: `pass_${account.id}_${i}`,
      kind: "redeem" as const,
      at: `${item!.validThrough ?? "2024-03-18"}T19:40:00.000Z`,
      collectibleId: item!.id,
      counterparty: item!.venue,
      accountId: account.id,
    }));
}

/**
 * How deeply buried a transaction is, in ten-minute blocks.
 *
 * Rounded to the nearest hour's worth before it is shown, so the server and
 * the client cannot disagree about it across the second it takes to hydrate —
 * a number that ticks between render and rehydration is a hydration error with
 * a plausible face on it.
 */
export function confirmationsSince(iso: string, now = Date.now()): number {
  const blocks = (now - Date.parse(iso)) / 600_000;
  return Math.max(1, Math.round(blocks / 6) * 6);
}

const FEEDS = new Map<string, ActivityEntry[]>();

export function activityFor(accountId: string): ActivityEntry[] {
  const cached = FEEDS.get(accountId);
  if (cached) return cached;
  const account = accounts.find((a) => a.id === accountId);
  if (!account) return [];
  const feed = [
    ...collectibleEvents(account),
    ...marketEvents(account),
    ...moneyEvents(account),
    ...passEvents(account),
    // Packs somebody sent. They stay in the feed after they are opened; what
    // changes is whether the row still draws a wrapper.
    ...arrivalEvents(account.id),
  ].sort((a, b) => b.at.localeCompare(a.at));
  FEEDS.set(accountId, feed);
  return feed;
}

/** The market-wide tape: what everyone else is doing, for the Activity tab. */
export function marketTape(limit = 40): ActivityEntry[] {
  const r = rng("tape");
  const pool = accounts.flatMap((a) => a.owns);
  return Array.from({ length: limit }, (_, i): ActivityEntry => {
    const id = r.pick(pool);
    const item = getCollectible(id);
    const price = item ? askingPrice(item) * r.range(0.6, 1.3) : 0.1;
    return {
      id: `tape_${i}`,
      kind: r.chance(0.68) ? "buy" : r.chance(0.5) ? "listing" : "offer",
      at: daysAgo(r.range(0, 4)),
      collectibleId: id,
      amount: price,
      usd: price * BSV_USD,
      counterparty: r.pick(traders).name,
      accountId: "market",
    };
  }).sort((a, b) => b.at.localeCompare(a.at));
}

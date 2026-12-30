import { accountById } from "./accounts";
import { collectionBySlug, getCollectible } from "./collections";
import { askingPrice, daysAgo, marketStats, traders } from "./market";
import { liveDrop, teaser } from "./launchpad";
import { rng } from "../rng";
import type { Notification } from "../types";

/**
 * The inbox. Everything here is something that happened to *your* collection —
 * an offer on a card you hold, a floor you were watching moving, a drop you
 * asked to be told about. Nothing generic, because a notification you did not
 * ask for is the fastest way to lose a collector.
 */

const CACHE = new Map<string, Notification[]>();

export function notificationsFor(accountId: string): Notification[] {
  const cached = CACHE.get(accountId);
  if (cached) return cached;
  const account = accountById.get(accountId);
  if (!account) return [];
  const r = rng(`notify:${accountId}`);
  const out: Notification[] = [];

  // Offers on things you hold.
  for (const id of account.owns.slice(0, 24)) {
    if (!r.chance(0.16)) continue;
    const item = getCollectible(id);
    if (!item) continue;
    const price = askingPrice(item) * r.range(0.4, 0.95);
    const trader = r.pick(traders);
    out.push({
      id: `n_offer_${id}`,
      kind: "offer",
      title: `${trader.name} offered ${Number(price.toFixed(8))} BSV`,
      body: `For your ${item.name}`,
      at: daysAgo(r.range(0, 5)),
      read: r.chance(0.3),
      collectibleId: id,
      href: `/collectible/${id}`,
    });
  }

  // Floor moves on what you follow — the whole point of the watchlist.
  for (const slug of account.watching) {
    const collection = collectionBySlug.get(slug);
    if (!collection) continue;
    const stats = marketStats(slug);
    const down = stats.change24h < 0;
    out.push({
      id: `n_floor_${slug}`,
      kind: "floor",
      title: `${collection.name} floor ${down ? "fell" : "rose"} ${Math.abs(stats.change24h * 100).toFixed(0)}%`,
      body: `Now ${stats.floor} BSV · ${stats.listed} listed`,
      at: daysAgo(r.range(0, 2)),
      read: r.chance(0.4),
      collection: slug,
      href: `/collection/${slug}`,
    });
  }

  out.push({
    id: "n_drop_live",
    kind: "drop",
    title: `${liveDrop.name} · Minting now`,
    body: `${liveDrop.supply - liveDrop.minted} of ${liveDrop.supply} left at ${liveDrop.price} BSV`,
    at: daysAgo(0.1),
    read: false,
    href: "/market/launchpad",
  });

  out.push({
    id: "n_drop_teaser",
    kind: "drop",
    title: teaser.title,
    body: "You asked to be told. Nothing yet, but the clock is running.",
    at: daysAgo(1.4),
    read: true,
    href: "/market/launchpad",
  });

  CACHE.set(
    accountId,
    out.sort((a, b) => b.at.localeCompare(a.at)),
  );
  return CACHE.get(accountId)!;
}

export function unreadCount(accountId: string): number {
  return notificationsFor(accountId).filter((n) => !n.read).length;
}

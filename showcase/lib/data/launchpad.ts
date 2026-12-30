import { collections, collectionSize, getCollection } from "./collections";
import { foxAt } from "./foxes";
import { marketStats } from "./market";
import { rng } from "../rng";
import type { Drop } from "../types";

export const liveDrop: Drop = {
  id: "fox-pack",
  name: "Pixel Foxes Pack",
  collection: "pixel-foxes",
  state: "live",
  price: 0.128,
  supply: 2000,
  minted: 1743,
  at: "2026-10-11T16:00:00.000Z",
  blurb:
    "Unwrap ten different Pixel Foxes. Compare coats, hats and accessories to find your favorite.",
  pack: { cards: 10, from: "pixel-foxes" },
};

/** The teaser. Nothing is revealed but the clock. */
export const teaser = {
  id: "unannounced",
  title: "Something is growing",
  subtitle: "A new set, from a name you know. Nothing else, yet.",
  at: "2026-10-28T17:00:00.000Z",
} as const;

/** Everything already in the app, presented as the drop it was. */
export const pastDrops: Drop[] = collections
  .filter((c) => c.slug !== liveDrop.collection)
  .map((c) => {
    const r = rng(`drop:${c.slug}`);
    const stats = marketStats(c.slug);
    return {
      id: `drop-${c.slug}`,
      name: c.name,
      collection: c.slug,
      state: "sold-out" as const,
      price: stats.floor * r.range(0.14, 0.52),
      supply: collectionSize(c),
      minted: collectionSize(c),
      at: `${c.released}T12:00:00.000Z`,
      image: c.cover.thumb,
    };
  })
  .sort((a, b) => b.at.localeCompare(a.at));

export function dropCollection(drop: Drop) {
  return drop.collection ? getCollection(drop.collection) : undefined;
}

/** Mint from the simulated part of the supply, outside the gift and album samples. */
export function openPack(packId: string, cards: number): string[] {
  const set = dropCollection(liveDrop);
  if (!set?.supply || cards > set.supply - set.items.length) return [];
  const r = rng(`pack:${packId}`);
  const chosen = new Set<string>();
  while (chosen.size < cards) {
    const item = foxAt(r.int(set.items.length, set.supply - 1));
    if (!item) return [];
    chosen.add(item.id);
  }
  return [...chosen];
}

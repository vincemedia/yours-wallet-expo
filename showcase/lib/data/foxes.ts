import { getCollection } from "./collections";
import { derive, drawFrom, rankIn, score } from "./rarity";
import { rng } from "../rng";
import type { Collectible } from "../types";

/**
 * A million foxes, twenty of which exist.
 *
 * Pixel Foxes is the one set in the catalogue the prototype cannot hold: the
 * indexer times out on a collection this size, and a million thumbnails is not
 * a download. So twenty are real — real outpoints, real traits, real pictures —
 * and the rest are made here, one at a time, as a grid asks for them.
 *
 * What makes that convincing is `traitShares`: the frequencies were counted
 * over three thousand foxes at build time, so a fabricated fox draws its coat
 * and its hat at the rates the real mint drew them. Four in five carry nothing
 * in their hands here too, and the one that does is worth something for the
 * same reason.
 *
 * Nothing is materialised in advance. `foxPage` is the only way in, it is
 * called with the window actually on screen, and the page holds what it gets —
 * so a fox that scrolls past is a fox nobody has to keep.
 */

export const FOX_SLUG = "pixel-foxes";

/**
 * The ones already made, by index.
 *
 * Identity is the whole point, not the arithmetic: a grid that appends sixty
 * more re-renders every tile above them unless the objects it is handed back
 * are the same objects it had before. Bounded, because a session that scrolls
 * far enough would otherwise keep a million foxes alive for the sake of a
 * hundred on screen.
 */
const MADE = new Map<number, Collectible>();
const KEEP = 8_192;

/**
 * One fox, by its place in the mint.
 *
 * The first twenty slots are the ones we actually downloaded, so the set opens
 * on real pictures with their own names and outpoints. Everything after is
 * made: it borrows one of those twenty pictures and is otherwise its own fox,
 * with its own number, traits and rank.
 */
export function foxAt(index: number): Collectible | undefined {
  const collection = getCollection(FOX_SLUG);
  if (!collection) return undefined;
  const real = collection.items;
  if (index < real.length) return real[index];

  const supply = collection.supply ?? real.length;
  if (index >= supply) return undefined;

  const cached = MADE.get(index);
  if (cached) return cached;

  const shares = collection.traitShares ?? {};
  const r = rng(`fox:${index}`);
  const art = real[r.int(0, real.length - 1)];
  const number = r.int(1, supply);
  const traits = drawFrom(derive(shares).pools, `fox-traits:${index}`);

  const made: Collectible = {
    id: `${FOX_SLUG}:${index}`,
    collection: FOX_SLUG,
    name: `Pixel Foxes #${number}`,
    shortName: `#${number}`,
    num: null,
    mintNumber: String(number),
    rarityLabel: null,
    traits,
    palette: art.palette,
    image: art.image,
    thumb: art.thumb,
    width: art.width,
    height: art.height,
    rank: rankIn(traits, shares, supply),
    rarityScore: score(traits, derive(shares).pools),
  };

  // Dropped wholesale rather than one at a time: the cost of losing identity
  // is one re-render, and tracking least-recently-used across a million keys
  // costs more than the re-render it saves.
  if (MADE.size >= KEEP) MADE.clear();
  MADE.set(index, made);
  return made;
}

/** A window of the mint, in order, for a grid that is still scrolling. */
export function foxPage(from: number, count: number): Collectible[] {
  const out: Collectible[] = [];
  for (let i = from; i < from + count; i += 1) {
    const fox = foxAt(i);
    if (!fox) break;
    out.push(fox);
  }
  return out;
}

/** `pixel-foxes:4218` → 4218. Null for anything that is not a made fox. */
export function foxIndex(id: string): number | null {
  if (!id.startsWith(`${FOX_SLUG}:`)) return null;
  const n = Number(id.slice(FOX_SLUG.length + 1));
  return Number.isInteger(n) && n >= 0 ? n : null;
}

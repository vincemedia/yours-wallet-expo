import { collectionBySlug, collections, itemsIn } from "./collections";
import { rng } from "../rng";
import type { Account, Asset, Collectible } from "../types";

const PRICES = {
  bsv: 18.62,
  free: 1,
  fire: 0.0144,
  // A billion of them at a market cap of $12.26M, which is what the token's
  // own page says. A price that does not divide into the cap is the first
  // thing anybody who knows the token would notice.
  nana: 0.01226,
};

/**
 * What one unit of each asset is worth in dollars.
 *
 * Exported because the activity log prices what moved, and a log that runs
 * every amount through the BSV rate reports eight hundred Nanas as fifteen
 * thousand dollars.
 */
export const assetPrice = (id: string): number =>
  PRICES[id as keyof typeof PRICES] ?? 0;

function assets(
  seed: string,
  bsv: number,
  free: number,
  fire: number,
  nana: number,
): Asset[] {
  const r = rng(`assets:${seed}`);
  return [
    {
      id: "bsv",
      ticker: "BSV",
      name: "Bitcoin SV",
      kind: "bsv",
      balance: bsv,
      decimals: 8,
      price: PRICES.bsv,
      change24h: r.range(-0.04, 0.07),
      color: "#EAB300",
    },
    {
      id: "free",
      ticker: "FREE",
      name: "Freedom Dollars",
      kind: "stable",
      balance: free,
      decimals: 2,
      price: PRICES.free,
      change24h: 0,
      color: "#A8B4BE",
    },
    {
      id: "fire",
      ticker: "FIRE",
      name: "FireSats",
      kind: "token",
      balance: fire,
      decimals: 0,
      price: PRICES.fire,
      change24h: r.range(-0.12, 0.22),
      color: "#F97316",
    },
    {
      id: "nana",
      ticker: "NANA",
      name: "Nanas",
      kind: "token",
      balance: nana,
      decimals: 0,
      price: PRICES.nana,
      change24h: r.range(-0.18, 0.14),
      color: "#F2C62E",
      icon: "/tokens/nana.svg",
    },
  ].filter((a) => a.balance > 0) as Asset[];
}

// Each avatar belongs to its deck. Keep the printed cards in album order
// so the gift walkthrough starts with Vapor Pepe and leaves gaps to trade for.
const rares = itemsIn("counterfeit-rares").map(item => item.id);
const foxes = itemsIn("pixel-foxes").map(item => item.id);

/**
 * A compressed public key, seeded so it is the same on the server and in the
 * browser. 02/03 prefix and sixty-four hex characters, because an identity key
 * that does not look like one teaches the wrong thing about what it is.
 */
export function identityKeyFor(seed: string): string {
  const r = rng(`identity:${seed}`);
  const hex = "0123456789abcdef";
  let body = "";
  for (let i = 0; i < 64; i += 1) body += hex[r.int(0, 15)];
  return `demo:${r.chance(0.5) ? "02" : "03"}${body}`;
}

export const accounts: Account[] = [
  {
    id: "trading",
    name: "Trading",
    handle: "trading@yours.org",
    address: "demo:1Bq8ZxYUNRK7mFJx2VtnqeVB9pGmzXk4dL",
    identityKey: identityKeyFor("trading"),
    blurb: "Foxes and cards for trade",
    avatarSeed: "marlowe-trading",
    avatarItem: foxes[2],
    assets: assets("trading", 0.4218, 184.5, 0, 0),
    owns: [...rares.slice(16, 20), foxes[2], foxes[9], foxes[15]],
    watching: ["counterfeit-rares"],
  },
  {
    id: "flexfolio",
    name: "Flexfolio",
    handle: "flexfolio@yours.org",
    address: "demo:1Jh4kTzPnWqS8dVxA3RuYbE6cNmLgF9pQ2",
    identityKey: identityKeyFor("flexfolio"),
    blurb: "The collection proper",
    avatarSeed: "marlowe-flexfolio",
    avatarItem: foxes[0],
    assets: assets("flexfolio", 11.734, 2140.0, 4820, 1250),
    owns: [...rares.slice(0, 16), foxes[0], foxes[4], foxes[7], foxes[11], foxes[13], foxes[17], foxes[19]],
    watching: ["counterfeit-rares", "pixel-foxes"],
  },
  {
    id: "watchlist",
    name: "Watch List",
    handle: "watchlist@yours.org",
    address: "demo:1Ns7vDqMhL4tXgR2wYbK8eZpA5cJfU3xT6",
    identityKey: identityKeyFor("watchlist"),
    blurb: "Watching, mostly",
    avatarSeed: "marlowe-watchlist",
    avatarItem: rares[22],
    assets: assets("watchlist", 0.0312, 12.4, 0, 0),
    owns: [rares[22], foxes[5], foxes[10]],
    watching: ["pixel-foxes"],
  },
];

export const accountById = new Map(accounts.map((a) => [a.id, a]));

export const defaultAccountId = "flexfolio";

/** How much of a collection an account holds. */
export function holdings(account: Account, slug: string): number {
  const owned = new Set(account.owns);
  return collectionBySlug.get(slug)?.items.filter((i) => owned.has(i.id)).length ?? 0;
}

/** Collections an account has at least one of, richest first. */
export function ownedCollections(account: Account) {
  const owned = new Set(account.owns);
  return collections
    .map((c) => ({
      collection: c,
      count: c.items.filter((i) => owned.has(i.id)).length,
    }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count);
}

/** Portfolio value of the money side, in USD. */
export function cashValue(account: Account): number {
  return account.assets.reduce((sum, a) => sum + a.balance * a.price, 0);
}

/**
 * A deck made in the app rather than shipped with it.
 *
 * Only the two things a person decided are stored — the name, and the seed
 * everything else hangs off. The handle, the address and the identity key are
 * derived, because a wallet that stores an address it could have computed is a
 * wallet with two answers to where your collectibles land.
 */
export interface MadeDeck {
  id: string;
  name: string;
  /** Bare, without the `@yours.org`. Fixed at the moment it was taken. */
  handle: string;
  /** Seeds the address, the identity key and the marble. */
  seed: string;
  createdAt: string;
  /** Restored from twelve words rather than made from nothing. */
  restored?: boolean;
}

/** Base58: no 0, O, I or l, because an address is a thing people copy by eye. */
const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

/**
 * A receiving address, seeded.
 *
 * Thirty-four characters starting with a 1, which is what a P2PKH address
 * looks like. Not a real one — there is no key behind it and no checksum in
 * it — but an address that does not look like an address teaches the wrong
 * thing about what you are being shown.
 */
export function addressFor(seed: string): string {
  const r = rng(`address:${seed}`);
  let out = "demo:1";
  for (let i = 0; i < 33; i += 1) out += B58[r.int(0, B58.length - 1)];
  return out;
}

/**
 * A handle from a deck's name, free of anything already taken.
 *
 * The rules are the namespace's own — lowercase, letters, numbers and
 * underscores — applied here rather than imported, because the handle module
 * reads the account list and an account list that read it back would be a
 * cycle. A name that collides gets a number, which is what every namespace in
 * the world does and what nobody is surprised by.
 */
export function handleFor(name: string, taken: Iterable<string> = []): string {
  const used = new Set(taken);
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, "")
      .replace(/^_+|_+$/g, "")
      .slice(0, 20) || "deck";
  // A handle has to have a letter in it, so one made entirely of digits gets
  // the word back in front of it rather than being rejected at this end.
  const stem = /[a-z]/.test(base) ? base : `deck${base}`;
  if (!used.has(stem)) return stem;
  for (let n = 2; n < 1000; n += 1) {
    const tried = `${stem}${n}`;
    if (!used.has(tried)) return tried;
  }
  return `${stem}${Date.now().toString(36)}`;
}

/**
 * A made deck as the rest of the app sees one.
 *
 * Empty, which is the point: a deck you just made holds nothing, follows
 * nothing and is worth nothing, and every screen in the app has to survive
 * that. It carries BSV and Freedom Dollars at zero rather than no assets at
 * all — a wallet supports the money whether or not any has arrived, and the
 * screens that convert between them reach for two of them by position.
 */
export function madeAccount(deck: MadeDeck): Account {
  return {
    id: deck.id,
    name: deck.name,
    handle: `${deck.handle}@yours.org`,
    address: addressFor(deck.seed),
    identityKey: identityKeyFor(deck.seed),
    blurb: deck.restored ? "Restored from twelve words" : "Nothing in it yet",
    avatarSeed: `made-${deck.seed}`,
    assets: [
      {
        id: "bsv",
        ticker: "BSV",
        name: "Bitcoin SV",
        kind: "bsv",
        balance: 0,
        decimals: 8,
        price: PRICES.bsv,
        change24h: 0,
        color: "#EAB300",
      },
      {
        id: "free",
        ticker: "FREE",
        name: "Freedom Dollars",
        kind: "stable",
        balance: 0,
        decimals: 2,
        price: PRICES.free,
        change24h: 0,
        color: "#A8B4BE",
      },
    ],
    owns: [],
    watching: [],
  };
}

/** What the name field ends up as: trimmed, and short enough to fit a card. */
export function deckName(raw: string): string {
  return raw.trim().slice(0, 32);
}

/**
 * The seed a made deck's address and key come out of.
 *
 * Its position in the list rather than the clock, so the deck list can show
 * the address a deck is *going* to have while somebody is still typing its
 * name. A preview of an address that then turns out to be a different address
 * is worse than no preview at all.
 */
export function deckSeed(name: string, index: number): string {
  return `made:${deckName(name)}:${index}`;
}

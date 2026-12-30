import { accounts, identityKeyFor } from "./accounts";
import { allCollectibles, itemsIn } from "./collections";
import { foxAt } from "./foxes";
import { traders } from "./market";
import { rng } from "../rng";
import type { Account } from "../types";

/**
 * Everybody the app can show you a showcase of.
 *
 * Your own three accounts are real. The eighteen traders are names on offers,
 * sales and provenance rows — and until now they were names and nothing else,
 * which meant a history of who has held a thing was a list of dead ends. A
 * collector reading provenance wants to know who those people are; that is
 * most of why provenance is interesting.
 *
 * So a trader gets a holding too: seeded off their handle, stable, and drawn
 * from the same catalogue as everything else, so the page they land on is the
 * same page your own showcase is.
 */

const BLURBS = [
  "Buys early, sells never",
  "Cards, mostly",
  "Here since the first mint",
  "One of everything, eventually",
  "Trades more than collects",
  "Quietly assembling a set",
  "Only the rare ones",
  "In it for the artwork",
];

const CACHE = new Map<string, Account>();

/** Everything that is already somebody's, across all of your decks. */
const YOURS = new Set(accounts.flatMap((a) => a.owns));

const spareRares = itemsIn("counterfeit-rares").filter(item => !YOURS.has(item.id));

function faceFor(handle: string): string | undefined {
  const r = rng(`face:${handle}`);
  const roll = r.next();
  if (roll < 0.6) return foxAt(r.int(2_000, 999_000))?.id;
  if (roll < 0.8 && spareRares.length) return r.pick(spareRares).id;
  return undefined;
}

/** A trader, dressed as an account so one page can show either. */
function persona(name: string, handle: string): Account {
  const cached = CACHE.get(handle);
  if (cached) return cached;

  const r = rng(`persona:${handle}`);
  const want = r.int(6, 34);
  const owns: string[] = [];
  const taken = new Set<string>();
  // Rejection sampling: a holding with the same card in it twice is a holding
  // nobody would believe, and the catalogue is small enough that collisions
  // are rare.
  for (let tries = 0; tries < want * 4 && owns.length < want; tries += 1) {
    const item = allCollectibles[r.int(0, allCollectibles.length - 1)];
    if (!item || taken.has(item.id)) continue;
    taken.add(item.id);
    owns.push(item.id);
  }

  // The face is something they hold, the way the real accounts do — so
  // whatever they are wearing goes into the holding too.
  const face = faceFor(handle);
  if (face && !taken.has(face)) owns.unshift(face);

  const built: Account = {
    id: `trader:${handle}`,
    name,
    handle,
    address: `1${handle}${r.int(1e8, 9e8)}Yours`,
    identityKey: identityKeyFor(handle),
    blurb: r.pick(BLURBS),
    avatarSeed: `trader-${handle}`,
    avatarItem: face,
    assets: [],
    owns,
    watching: [],
  };

  CACHE.set(handle, built);
  return built;
}

/**
 * The showcase behind a handle, whether it is one of yours or somebody else's.
 *
 * Your accounts answer to the part before the @; traders answer to their
 * number, which is what every row in the app already links to.
 */
export function personaFor(handle: string): Account | undefined {
  const mine = accounts.find((a) => a.handle.split("@")[0] === handle);
  if (mine) return mine;
  const trader = traders.find((t) => t.handle === handle);
  return trader ? persona(trader.name, trader.handle) : undefined;
}

/**
 * What a person is called where you type a recipient.
 *
 * Nobody reads an identity key. The thing a collector actually has written
 * down is a paymail, and most people in this prototype have one — some on
 * yours.org, some on the wallets they came from. A handful genuinely do not,
 * and those are the ones where a sixty-six character key is the honest answer
 * rather than the lazy one; a picker that pretends everybody has a friendly
 * name teaches you nothing about the day somebody pastes a key.
 *
 * Seeded off the handle, so a person is called the same thing on every screen
 * and on both sides of hydration.
 */
const DOMAINS = ["yours.org", "handcash.io", "relayx.io"];

export function paymailFor(handle: string, name: string): string | undefined {
  const r = rng(`paymail:${handle}`);
  // Roughly one in six keeps nothing but a key.
  if (r.next() < 0.17) return undefined;
  const user = name.toLowerCase().replace(/[^a-z0-9]/g, "") || `id${handle}`;
  return `${user}@${DOMAINS[r.int(0, DOMAINS.length - 1)]}`;
}

/** The handle to link a name to, for the places that only carry a name. */
export function handleOf(name: string): string | undefined {
  if (name === "You") return undefined;
  const mine = accounts.find((a) => a.name === name);
  if (mine) return mine.handle.split("@")[0];
  return traders.find((t) => t.name === name)?.handle;
}

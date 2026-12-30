import { accounts } from "./accounts";
import { traders } from "./market";
import { formatDate } from "../format";

/**
 * Names in the yours.org namespace.
 *
 * Every deck ships with a handle it did not choose — `flexfolio@yours.org` —
 * and that one is free forever. A name you pick is rented, priced by length,
 * because length is the only honest measure of scarcity in a namespace: there
 * are twenty-six one-letter handles and there will never be more.
 *
 * Rented rather than sold on purpose. A name sold once is a name squatted
 * forever, and a collecting app whose namespace is full of nothing is a
 * collecting app nobody can be found in.
 */

export const MIN_LENGTH = 1;
export const MAX_LENGTH = 24;

/** Monthly price by length. Seven characters and up share the last tier. */
const TIERS: { length: number; monthly: number }[] = [
  { length: 1, monthly: 36.9 },
  { length: 2, monthly: 21.8 },
  { length: 3, monthly: 6.9 },
  { length: 4, monthly: 3.69 },
  { length: 5, monthly: 2.18 },
  { length: 6, monthly: 0.69 },
  { length: 7, monthly: 0.218 },
];

export function priceFor(name: string): { monthly: number; yearly: number } {
  const n = Math.max(MIN_LENGTH, name.length);
  const tier = TIERS.find((t) => t.length === n) ?? TIERS[TIERS.length - 1];
  // A year costs ten months, so two are free and the longer commitment is the
  // one that is actually cheaper rather than the one that merely looks it.
  return {
    monthly: tier.monthly,
    yearly: Math.round(tier.monthly * 10 * 1000) / 1000,
  };
}

/** The whole curve, for showing what the next character down would cost. */
export const tiers = TIERS;

/** $0.218 keeps its third decimal; everything else is plain cents. */
export const formatHandlePrice = (n: number) =>
  `$${Math.abs(n * 100 - Math.round(n * 100)) < 1e-6 ? n.toFixed(2) : n.toFixed(3)}`;

/** Names the service keeps: the brand, and roles somebody could hide behind. */
const RESERVED = new Set([
  "admin", "administrator", "support", "help", "security", "official", "team",
  "staff", "yours", "wallet", "mint", "market", "marketplace", "shop", "bsv",
  "bitcoin", "bitcoinsv", "satoshi", "1sat", "ordinals", "billing", "payments",
  "root", "system", "moderator", "mod", "null", "undefined", "everyone", "here",
  "collection", "collections", "explore", "community", "cash", "decks",
]);

/** A basic filter. The real service would use a proper list. */
const BLOCKED = /(fuck|shit|cunt|nigg|fag|rape|nazi|hitler|porn|whore|slut|bitch|dick|cock|pussy)/;

/**
 * Already somebody's.
 *
 * The traders are real residents of this namespace, so their handles are gone;
 * the rest is a demo list of the names anybody would reach for first, which is
 * exactly the set a namespace runs out of.
 */
const TAKEN = new Set([
  ...traders.map((t) => t.handle),
  ...accounts.map((a) => a.handle.split("@")[0]),
  "pepe", "kek", "frog", "fox", "card", "cards", "rare", "grail", "mint",
  "whale", "ace", "king", "queen", "gold", "moon", "degen", "based", "art",
]);

export type HandleCheck =
  | { ok: true; name: string; monthly: number; yearly: number }
  | { ok: false; error: string; suggestion?: string };

export function checkHandle(
  raw: string,
  { current }: { current?: string } = {},
): HandleCheck {
  const name = raw.trim().toLowerCase();
  if (!name.length) return { ok: false, error: "Type a handle" };
  if (name.length > MAX_LENGTH)
    return { ok: false, error: `At most ${MAX_LENGTH} characters` };
  if (!/^[a-z0-9_]+$/.test(name))
    return { ok: false, error: "Letters, numbers and _ only" };
  if (/^[0-9_]+$/.test(name))
    return { ok: false, error: "Needs at least one letter" };
  if (name.startsWith("_") || name.endsWith("_") || name.includes("__"))
    return { ok: false, error: "_ cannot start, end or repeat" };
  if (BLOCKED.test(name)) return { ok: false, error: "That handle is not allowed" };
  if (RESERVED.has(name)) return { ok: false, error: "That handle is reserved" };
  if (name === current) return { ok: false, error: "You already have this one" };
  if (TAKEN.has(name)) {
    const suggestion = [`the${name}`, `${name}hq`, `${name}_`, `real${name}`].find(
      (s) => !TAKEN.has(s) && !RESERVED.has(s) && s.length <= MAX_LENGTH,
    );
    return { ok: false, error: "Already taken", suggestion };
  }
  return { ok: true, name, ...priceFor(name) };
}

/** What a rented name costs for the term chosen. */
export function costOf(plan: { monthly: number; billing: "monthly" | "yearly" }): number {
  return plan.billing === "yearly"
    ? Math.round(plan.monthly * 10 * 1000) / 1000
    : plan.monthly;
}


/**
 * Days until the next renewal.
 *
 * A rented name that lapses is a name somebody else can take, and the app
 * knowing the date while never mentioning it is the wallet keeping a secret
 * that costs you the thing you are paying for.
 */
export function daysToRenewal(since: string, billing: "monthly" | "yearly"): number {
  const d = nextRenewal(since, billing);
  return Math.max(0, Math.ceil((d.getTime() - Date.now()) / 86_400_000));
}

function nextRenewal(since: string, billing: "monthly" | "yearly"): Date {
  const d = new Date(since);
  const now = Date.now();
  if (d.getTime() > now) return d;
  while (d.getTime() <= now) {
    if (billing === "yearly") d.setFullYear(d.getFullYear() + 1);
    else d.setMonth(d.getMonth() + 1);
  }
  return d;
}

/** The next renewal after today, stepping forward from when it was taken. */
export function renewsOn(since: string, billing: "monthly" | "yearly"): string {
  return formatDate(nextRenewal(since, billing).toISOString());
}

/** Close enough that somebody would want to be told. */
export const RENEWAL_WARNING_DAYS = 10;

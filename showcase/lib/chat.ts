import { getCollectible } from "./data/collections";
import { askingPrice, traders } from "./data/market";
import { identityKeyFor } from "./data/accounts";
import { paymailFor, personaFor } from "./data/personas";
import { formatBsv } from "./format";
import { hashUnit, rng } from "./rng";
import type { Collectible } from "./types";

/**
 * Talking to other collectors, across wallets.
 *
 * Everything a trade needs was already here — a want list, offers, swaps, a
 * showcase — and the one thing collectors actually do first was not. You
 * cannot ask somebody whether they would part with it.
 *
 * Addressed the way BRC-169 addresses an identity: `@handle@ecosystem`, where
 * the ecosystem is an internet domain and is the sole authority for handles
 * inside it. There is no central registry, which is the point — `@matty@yours`
 * and `@matty@handcash` are two different people, and each host answers only
 * for its own names. The local ecosystem's handles are written bare, which
 * section 2.2 defines as shorthand for "mine".
 *
 * So a Yours collector can talk to somebody on HandCash without either of them
 * leaving their wallet, and the thread says which wallet the other person is
 * in — because that is a thing worth knowing before you send them a card.
 */

export interface Ecosystem {
  id: string;
  name: string;
  /** The dotless short form. BRC-169 §2.1(5) tells the two apart by the dot. */
  alias: string;
  /** The fully-qualified authority, shown wherever only an alias is known. */
  domain: string;
  icon?: string;
  /** True for the one we are signed into, whose handles need no suffix. */
  local?: boolean;
  /** Twetch and Nexus number their accounts; the display name is separate. */
  numeric?: boolean;
}

export const ECOSYSTEMS: Ecosystem[] = [
  {
    id: "yours",
    name: "Yours",
    alias: "yours",
    domain: "yours.org",
    local: true,
  },
  {
    id: "handcash",
    name: "HandCash",
    alias: "handcash",
    domain: "handcash.io",
    icon: "/ecosystems/handcash.webp",
  },
  {
    id: "twetch",
    name: "Twetch",
    alias: "twetch",
    domain: "twetch.com",
    icon: "/ecosystems/twetch.svg",
    numeric: true,
  },
  {
    id: "nexus",
    name: "Nexus",
    alias: "nexus",
    domain: "nexus.free",
    icon: "/ecosystems/nexus.svg",
  },
  {
    id: "relayx",
    name: "RelayX",
    alias: "relayx",
    domain: "relayx.io",
  },
];

/** The wallets a paymail domain belongs to, for the people who have one. */
const BY_DOMAIN: Record<string, string> = {
  "yours.org": "yours",
  "handcash.io": "handcash",
  "relayx.io": "relayx",
};

export const ecosystemOf = (id: string) =>
  ECOSYSTEMS.find((e) => e.id === id) ?? ECOSYSTEMS[0];

/**
 * Which wallet somebody is in.
 *
 * Read off the paymail the rest of the app already gives them rather than
 * rolled separately: a collector listed as `geir@relayx.io` in the directory
 * and addressed as `@geir@nexus` in a thread is one person with two stories,
 * and the one screen where both appear is the picker that opens the thread.
 *
 * The ones with no paymail are the ones that only ever had a number and a
 * key, which is Twetch and Nexus. Seeded on the handle, so they stay put
 * across screens and across hydration.
 */
export function ecosystemFor(handle: string): Ecosystem {
  const paymail = paymailFor(handle, personaFor(handle)?.name ?? handle);
  const mapped = paymail && BY_DOMAIN[paymail.split("@")[1] ?? ""];
  if (mapped) return ecosystemOf(mapped);
  return hashUnit(`eco:${handle}`) < 0.55
    ? ecosystemOf("twetch")
    : ecosystemOf("nexus");
}

/**
 * A person's address, as BRC-169 writes one.
 *
 * The suffix is dropped for the local ecosystem and kept everywhere else.
 * `qualified` swaps the alias for the full domain, which §2.4(3) requires
 * wherever only an unverified alias is known — the profile card, and the one
 * line of a `/whois`.
 */
export function addressOf(
  handle: string,
  { qualified = false }: { qualified?: boolean } = {},
): string {
  const eco = ecosystemFor(handle);
  if (eco.local && !qualified) return `@${handle}`;
  return `@${handle}@${qualified ? eco.domain : eco.alias}`;
}

/**
 * BRC-169 §2.3's confusability skeleton: lowercase, drop punctuation, fold the
 * character sets that are indistinguishable in ASCII. Two handles sharing a
 * skeleton are worth a warning before money moves.
 */
export const skeleton = (handle: string) =>
  handle
    .toLowerCase()
    .replace(/[._-]/g, "")
    .replace(/[0o]/g, "o")
    .replace(/[1li]/g, "l")
    .replace(/[5s]/g, "s");

/* ------------------------------------------------------------- messages */

export interface ChatMessage {
  id: string;
  /** A handle, or "me". */
  from: string;
  at: string;
  text?: string;
  /** A card held up in the thread. */
  collectibleId?: string;
  /** What a slash command did, written where it happened. */
  did?: { verb: string; line: string; href?: string };
  /** A trade, put on the table where it was agreed. */
  deal?: Deal;
}

/* ---------------------------------------------------------------- deals */

/**
 * The trades this app does, in a thread.
 *
 * Everything here already existed somewhere: a bid on a card is the offers
 * screen, an asking price is a listing, a swap is the trade screen, a request
 * for money is the other half of the send screen. What they had in common was
 * that agreeing to one meant leaving the conversation that agreed it — and a
 * deal struck in a thread and settled three screens away is a deal with no
 * record of what was actually said.
 *
 * So the deal is a message. It carries its own numbers, it is answered where
 * it was made, and what it does when it is answered is the same store action
 * the dedicated screen would have called. The thread becomes the receipt.
 *
 * `mine` and `theirs` are always written from the sender's side and read from
 * the reader's, which is the one thing a two-sided object has to be careful
 * about: a swap that looks the same to both people is a swap one of them has
 * misunderstood.
 */
export type DealKind =
  /** Cash for a card the other person holds. */
  | "bid"
  /** A card of the sender's, at a price. */
  | "sale"
  /** Cards for cards, with or without something to even it up. */
  | "swap"
  /** A request for money. */
  | "ask"
  /** Money already sent. A receipt, not a question. */
  | "paid"
  /** A card already handed over. Also a receipt. */
  | "gift";

export interface Deal {
  kind: DealKind;
  /** The card at the middle of a bid, a sale or a gift. */
  collectibleId?: string;
  /** A swap, from the sender's side. */
  mine?: string[];
  theirs?: string[];
  /** BSV: the bid, the ask, the price, or the sweetener on a swap. */
  bsv?: number;
  /** Cash that has already moved. */
  assetId?: string;
  amount?: number;
}

/** Where a deal got to. Open until somebody answers it. */
export type DealState = "open" | "accepted" | "declined" | "withdrawn";

/** Receipts are not questions: nothing to accept, nothing to decline. */
export const isOpenKind = (kind: DealKind) =>
  kind === "bid" || kind === "sale" || kind === "swap" || kind === "ask";

export interface Thread {
  handle: string;
  name: string;
  messages: ChatMessage[];
}

/* ------------------------------------------------------------- commands */

export interface CommandSpec {
  verb: string;
  usage: string;
  summary: string;
  /** What it needs before it can run. */
  needs?: "card" | "amount";
}

/**
 * The verbs worth having here.
 *
 * Not a general command line. Nexus has thirty of these because it is a
 * wallet's whole surface; this is a collecting app, and what two collectors
 * do to each other is a short list: show each other things, bid on them, put
 * a price on them, swap them, pay for them, ask to be paid.
 *
 * Every one of them lands in the thread as the deal it is, answerable where
 * it was made. A command that only prints a message is a command that lied
 * about doing something, and a command that walks you to another screen to
 * finish is a conversation you have left.
 */
export const COMMANDS: CommandSpec[] = [
  {
    verb: "show",
    usage: "/show <card>",
    summary: "Hold one of yours up in the thread.",
    needs: "card",
  },
  {
    verb: "bid",
    usage: "/bid <amount>",
    summary: "Offer cash for something they hold.",
    needs: "amount",
  },
  {
    verb: "sell",
    usage: "/sell <amount>",
    summary: "Put a price on one of yours.",
    needs: "amount",
  },
  {
    verb: "swap",
    usage: "/swap",
    summary: "Offer the swap both your lists agree on.",
  },
  {
    verb: "pay",
    usage: "/pay <amount>",
    summary: "Send them BSV now.",
    needs: "amount",
  },
  {
    verb: "ask",
    usage: "/ask <amount>",
    summary: "Ask them for BSV.",
    needs: "amount",
  },
  {
    verb: "gift",
    usage: "/gift <card>",
    summary: "Hand one of yours over, for nothing.",
    needs: "card",
  },
  {
    verb: "whois",
    usage: "/whois",
    summary: "Who this is, and what their wallet answers for.",
  },
  {
    verb: "help",
    usage: "/help",
    summary: "This list.",
  },
];

export interface Parsed {
  verb: string;
  rest: string;
  known: boolean;
}

/** What somebody typed, if it was a command at all. */
export function parseCommand(input: string): Parsed | null {
  const trimmed = input.trim();
  if (!trimmed.startsWith("/")) return null;
  const [word, ...rest] = trimmed.slice(1).split(/\s+/);
  const verb = word.toLowerCase();
  return {
    verb,
    rest: rest.join(" "),
    known: COMMANDS.some((c) => c.verb === verb),
  };
}

/* ------------------------------------------------------------- the whois */

export interface Whois {
  address: string;
  qualified: string;
  identityKey: string;
  /** Where messages for this handle are left. */
  messagebox: string;
  certificate: "valid" | "unverified";
  checkedAgo: string;
  attestations: number;
  /** Anything the host says about them that nothing has attested to. */
  unverified: string[];
}

/**
 * Everything `/whois` must show: the attested identity, without transacting.
 *
 * Derived from the handle so it is the same every time, and careful about the
 * difference between what a key proves and what a host merely claims — the
 * display name and the picture are the host's word, and the card says so.
 */
export function whoisOf(handle: string, name: string): Whois {
  const r = rng(`whois:${handle}`);
  const eco = ecosystemFor(handle);
  return {
    address: addressOf(handle),
    qualified: addressOf(handle, { qualified: true }),
    identityKey: identityKeyFor(`chat:${handle}`),
    messagebox: `${eco.domain}/messagebox`,
    certificate: r.chance(0.82) ? "valid" : "unverified",
    checkedAgo: r.chance(0.5) ? "a minute ago" : "an hour ago",
    attestations: r.int(1, 9),
    unverified: ["display name", "picture", ...(name.length > 8 ? ["bio"] : [])],
  };
}

/* ------------------------------------------------------------- the seed */

const OPENERS = [
  "Saw you closed the Counterfeit Rares set. Nicely done.",
  "Are the Survivors in your trade binder up for anything?",
  "That hoodie is unredeemed, right?",
  "Any chance you would split the Pixel Foxes set?",
  "Heard you were after a Sentinel. I have a spare.",
  "Is the Counterfeit still for sale or did it go?",
];

const REPLIES = [
  "Depends what you have.",
  "Not that one, sorry. The others are fair game.",
  "It is. Make me an offer and I will look at it tonight.",
  "I would do it for the right card rather than for money.",
  "Go on then.",
];

/**
 * Conversations that were already going when you arrived.
 *
 * Seeded off the people the rest of the app already knows, so the person you
 * are mid-trade with in Community is the person in the thread — an inbox full
 * of strangers is an inbox that teaches you nothing about the app it is in.
 */
export function seededThreads(ownedIds: Iterable<string>): Thread[] {
  const owned = [...ownedIds];
  return traders.slice(0, 6).map((trader, i) => {
    const r = rng(`thread:${trader.handle}`);
    const start = Date.now() - (i * 7 + r.int(1, 30)) * 3_600_000;
    const card = owned.length ? getCollectible(r.pick(owned)) : undefined;

    const messages: ChatMessage[] = [
      {
        id: `m_${trader.handle}_1`,
        from: trader.handle,
        at: new Date(start).toISOString(),
        text: r.pick(OPENERS),
      },
      {
        id: `m_${trader.handle}_2`,
        from: "me",
        at: new Date(start + 11 * 60_000).toISOString(),
        text: r.pick(REPLIES),
      },
    ];

    // Half of them put a card on the table, which is what the thread is for.
    if (card && r.chance(0.55)) {
      messages.push({
        id: `m_${trader.handle}_3`,
        from: r.chance(0.5) ? "me" : trader.handle,
        at: new Date(start + 23 * 60_000).toISOString(),
        collectibleId: card.id,
        text: r.chance(0.5) ? "This one." : undefined,
      });
    }

    /**
     * And a third of them have left something on the table.
     *
     * A thread with an open bid in it is the only way to see what answering
     * one looks like without making one first — and the person who most
     * needs to see that is the person deciding whether any of this is worth
     * typing into. Their side, always: a deal of your own is one you can
     * only wait on.
     */
    const deal = dealFor(r, trader.handle, card);
    if (deal) {
      messages.push({
        id: `m_${trader.handle}_4`,
        from: trader.handle,
        at: new Date(start + 41 * 60_000).toISOString(),
        text: deal.said,
        deal: deal.deal,
      });
    }

    return { handle: trader.handle, name: trader.name, messages };
  });
}

/**
 * One deal, already on the table, or none.
 *
 * Bids are on something the deck actually holds, priced against what the book
 * says it is worth — a seeded offer at a number nobody would take teaches the
 * wrong thing about the screen that answers it.
 */
function dealFor(
  r: ReturnType<typeof rng>,
  handle: string,
  card: Collectible | undefined,
): { deal: Deal; said: string } | null {
  const roll = r.next();
  if (card && roll < 0.22) {
    const estimate = askingPrice(card);
    // Generous enough to be a real decision, not so generous it is a trick.
    const bsv = round4(estimate * r.range(0.88, 1.12));
    return {
      deal: { kind: "bid", collectibleId: card.id, bsv },
      said: `${formatBsv(bsv)} BSV for the ${card.shortName}, if you are open to it.`,
    };
  }
  if (roll < 0.34) {
    const bsv = round4(r.range(0.004, 0.06));
    return {
      deal: { kind: "ask", bsv },
      said: "For the two from last week. No rush.",
    };
  }
  if (roll < 0.44) {
    const theirs = personaFor(handle)?.owns?.[0];
    const item = theirs ? getCollectible(theirs) : undefined;
    if (!item) return null;
    const bsv = round4(askingPrice(item) * r.range(0.9, 1.05));
    return {
      deal: { kind: "sale", collectibleId: item.id, bsv },
      said: `Letting the ${item.shortName} go if you want it.`,
    };
  }
  return null;
}

/** Four places is what the rest of the app shows a BSV figure to. */
const round4 = (n: number) => Math.round(n * 10_000) / 10_000;

/** The newest line in a thread, for the list. */
export function preview(thread: Thread): ChatMessage | undefined {
  return thread.messages[thread.messages.length - 1];
}

/** What a message says in one line, where the card is the message. */
export function previewText(message: ChatMessage | undefined): string {
  if (!message) return "";
  if (message.text) return message.text;
  if (message.deal) return dealLine(message.deal);
  if (message.collectibleId) {
    const item = getCollectible(message.collectibleId);
    return item ? `Sent ${item.shortName}` : "Sent a card";
  }
  if (message.did) return message.did.line;
  return "";
}

/** A deal in one line, for a list that has no room to draw it. */
export function dealLine(deal: Deal): string {
  const item = deal.collectibleId ? getCollectible(deal.collectibleId) : undefined;
  const bsv = formatBsv(deal.bsv ?? deal.amount ?? 0);
  switch (deal.kind) {
    case "bid":
      return `Offered ${bsv} BSV for ${item?.shortName ?? "a card"}`;
    case "sale":
      return `${item?.shortName ?? "A card"} for ${bsv} BSV`;
    case "swap":
      return "Proposed a swap";
    case "ask":
      return `Asked for ${bsv} BSV`;
    case "paid":
      return `Sent ${bsv} BSV`;
    case "gift":
      return `Sent ${item?.shortName ?? "a card"}`;
  }
}

/** Cards the deck could hold up, newest and best first. */
export function showable(ownedIds: Iterable<string>): Collectible[] {
  return ([...ownedIds].map(getCollectible).filter(Boolean) as Collectible[])
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 24);
}

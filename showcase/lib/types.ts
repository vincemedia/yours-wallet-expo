/** The domain, as the prototype models it. */

export interface Trait {
  name: string;
  value: string | number;
  displayType?: string;
  /** Grand Tardinians describe each attribute rather than just naming it. */
  details?: { name: string; description: string };
}

export interface Palette {
  /** One to three hex stops, most defining first. */
  stops: string[];
  average: string;
  luminance: number;
}

export interface Media {
  image: string;
  thumb: string;
  width: number;
  height: number;
}

export type PassStatus = "valid" | "redeemed" | "expired";

/** An item. Never called an NFT anywhere in the product. */
export interface Collectible extends Media {
  id: string;
  /** Slug of the collection it belongs to. */
  collection: string;
  /** Which release of that set, where the set has releases. */
  expansion?: string;
  name: string;
  /**
   * The name with the collection's own name stripped off the front, which is
   * what a tile under a collection header should actually say.
   */
  shortName: string;
  /** Inscription number, where it has one. */
  num: string | null;
  mintNumber: string | null;
  rarityLabel: string | null;
  traits: Trait[];
  palette: Palette;

  /** 1 = rarest in its collection. */
  rank: number;
  /** Sum of inverse trait frequencies; the basis for `rank`. */
  rarityScore: number;

  /**
   * How many of this card were issued.
   *
   * Absent means one — a 1/1, which is most of what is on chain. Where a set
   * printed a run, the number matters: a card with 218 copies is a card you
   * can realistically go and buy, and a set of 1/1s is a set nobody will ever
   * finish, which is the difference between a want list and a wish.
   */
  editions?: number;

  /**
   * A glTF model, where the collectible is one.
   *
   * The still is still the artwork — it is what a grid draws and what a share
   * card embeds — and this is what the thing actually is when somebody opens
   * it. Absent for everything flat, which is almost everything.
   */
  model?: string;

  /** Passes and tickets carry a life cycle the art does not. */
  issuer?: string;
  venue?: string;
  serial?: string;
  contract?: string;
  url?: string;
  attained?: string;
  validThrough?: string;
  kind?: "ticket" | "membership" | "certificate";
  status?: PassStatus;
  /**
   * A collectible that is also a receipt for an object.
   *
   * The holder can have the thing itself posted to them, once, in a size —
   * and the collectible says redeemed from then on. Distinct from
   * `status`, which is a pass being used up at a door: this is the first
   * case in the catalogue where the chain stands for something you can
   * put on.
   */
  physical?: { item: string; sizes: string[] };
}

/**
 * One release within a set.
 *
 * Champions TCG mints every expansion as its own collection on chain. In a
 * wallet they are one thing you collect, so they are folded into a single
 * collection and each release survives as this: a name, the code a card prints
 * in its corner, and something to put on a tile.
 */
export interface Expansion {
  slug: string;
  name: string;
  /** Three or four letters, the way a card prints its set. */
  code: string;
  released: string;
  /** The promotional logo, where the set has one. */
  logo?: Media;
  /** The set's own best card: the tile art, and the ground behind a logo. */
  art: Media;
  palette: Palette;
  count: number;
}

export interface Collection {
  slug: string;
  outpoint: string;
  /** The shape every tile in this set is cropped to. */
  aspect: "square" | "portrait" | "landscape";
  /** True when every item carries the same rarity label, so it says nothing. */
  uniformRarity: boolean;
  name: string;
  description: string | null;
  app: string | null;
  /** Where the project lives, where its publisher has a site worth leaving for. */
  site?: string | null;
  cover: Media;
  /** Raw royalty terms from the collection inscription, where it has any. */
  royalties: string | null;
  /**
   * What fronts this set in a list or a grid. Usually the cover; its own best
   * item where the cover is a stock mark shared with another set.
   */
  cardArt: Media;
  palette: Palette;
  /** How many of the items share artwork, before dedupe. */
  distinctArtwork: number;
  items: Collectible[];
  /**
   * What the mint says it is, where that is more than we hold art for. Absent
   * on every set the prototype downloaded whole, and `items.length` is the
   * answer there; present on Pixel Foxes, which is a million.
   */
  supply?: number;
  /**
   * How often each trait value occurs across the whole mint, measured rather
   * than counted from `items`. A twenty-item sample of a million cannot tell
   * you that four foxes in five carry nothing in their hands.
   */
  traitShares?: Record<string, Record<string, number>>;
  /** Releases within the set, newest first. Only some sets have any. */
  expansions?: Expansion[];
  /** Launch date we present for the set. */
  released: string;
  category: string;
}

/** How rare a given trait value is within its collection. */
export interface TraitStat {
  name: string;
  value: string;
  count: number;
  /** 0–1 */
  share: number;
}

export type AssetKind = "bsv" | "stable" | "token";

/** A name rented in the yours.org namespace. */
export interface HandlePlan {
  /** The bare name, without the domain. */
  name: string;
  /** What it costs a month at the length it is. */
  monthly: number;
  billing: "monthly" | "yearly";
  /** When it was taken, as an ISO date; renewals step from here. */
  since: string;
  /** The free handle to fall back to when it is let go. */
  fallback: string;
}

export interface Asset {
  id: string;
  ticker: string;
  name: string;
  kind: AssetKind;
  /** Units held, in the asset's own denomination. */
  balance: number;
  decimals: number;
  /** USD per unit. */
  price: number;
  /** 24h move, as a fraction. */
  change24h: number;
  color: string;
  icon?: string;
}

export interface Account {
  id: string;
  name: string;
  handle: string;
  /** 1Sat ordinal address this account receives collectibles at. */
  address: string;
  /**
   * The account's identity key: the compressed public key everything it signs
   * is signed against. An address is where a payment lands and changes with
   * the UTXO; this is who the account *is*, and it is the thing worth showing
   * somebody who asks for your details.
   */
  identityKey: string;
  blurb: string;
  /** Seeds the marble fallback avatar. */
  avatarSeed: string;
  /** A collectible this account holds, worn as its picture. */
  avatarItem?: string;
  assets: Asset[];
  /** Collectible ids held by this account. */
  owns: string[];
  /** Collection slugs followed but not owned. */
  watching: string[];
}

export interface MarketStats {
  /** Lowest asking price, in BSV. */
  floor: number;
  /** Highest collection-wide offer, in BSV. */
  topOffer: number;
  listed: number;
  holders: number;
  offers: number;
  /** All-time volume in BSV. */
  volume: number;
  sales: number;
  /** 24h floor move, as a fraction. */
  change24h: number;
  /** 30 daily volume readings, oldest first, in BSV. */
  history: number[];
}

export interface Listing {
  id: string;
  collectibleId: string;
  price: number;
  seller: string;
  listedAt: string;
}

export type OfferScope = "item" | "collection";

export interface Offer {
  id: string;
  scope: OfferScope;
  /** Set when scope is "item". */
  collectibleId?: string;
  collection: string;
  price: number;
  from: string;
  fromHandle: string;
  madeAt: string;
  /** How many of this collection the offerer's counterparty holds. */
  youOwn: number;
  /** Negative means below floor. */
  vsFloor: number;
}

export type TradeState = "incoming" | "outgoing" | "accepted" | "declined";

export interface Trade {
  id: string;
  state: TradeState;
  counterparty: string;
  counterpartyHandle: string;
  /** Items they are offering you. */
  theirs: string[];
  /** Items of yours they want. */
  yours: string[];
  /** Positive means they are adding BSV on top. */
  sweetener: number;
  at: string;
  note?: string;
}

/**
 * One round of a negotiation over a swap.
 *
 * The whole offer each time rather than a diff: a counter that only says "and
 * one more card" has to be read against everything above it to know what is
 * actually on the table, and the one thing a trade screen cannot afford is
 * ambiguity about what you are about to press accept on.
 */
export interface TradeCounter {
  id: string;
  by: "you" | "them";
  /** Items they are offering you, as of this round. */
  theirs: string[];
  /** Items of yours they want, as of this round. */
  yours: string[];
  /** Positive means they are adding BSV on top; negative means you are. */
  sweetener: number;
  note?: string;
  at: string;
}

export type ActivityKind =
  | "mint"
  | "buy"
  | "sell"
  | "transfer-in"
  | "transfer-out"
  | "offer"
  | "listing"
  | "redeem"
  | "burn"
  | "swap"
  | "send"
  | "receive";

export interface ActivityEntry {
  id: string;
  kind: ActivityKind;
  at: string;
  /** Set for everything that moves a collectible. */
  collectibleId?: string;
  /** Set for everything that moves money. */
  assetId?: string;
  amount?: number;
  /** USD at the time, for display. */
  usd?: number;
  counterparty?: string;
  /** What the money was for, where it was not a collectible. */
  note?: string;
  /**
   * A line a person wrote and sent along with it.
   *
   * Kept apart from `note`, which is the app's own label for a movement — a
   * rented name, a sponsored slot, the ticker that moved. One is a caption we
   * wrote and the other is somebody talking, and a feed that quotes them the
   * same way is putting words in our own mouth.
   */
  message?: string;
  accountId: string;
}

export type DropState = "live" | "upcoming" | "sold-out";

export interface Drop {
  id: string;
  name: string;
  /** Collection slug this drop mints into, when it is one of ours. */
  collection?: string;
  state: DropState;
  /** Mint price in BSV. */
  price: number;
  supply: number;
  minted: number;
  /** ISO date; for upcoming drops this is what the countdown runs to. */
  at: string;
  image?: string;
  blurb?: string;
  /** Pack drops open into cards. */
  pack?: { cards: number; from: string };
}

export interface Folder {
  id: string;
  name: string;
  /** Collectible ids the user has filed here. */
  items: string[];
  /** Everything in here is advertised as available to trade. */
  forTrade: boolean;
  /** Collectible id whose artwork fronts the folder. */
  coverId?: string;
  createdAt: string;
}

export interface Notification {
  id: string;
  kind:
    | "offer"
    | "sale"
    | "drop"
    | "floor"
    | "trade"
    | "follow"
    | "greeting"
    | "catch"
    | "bid"
    | "renewal"
    | "gift"
    | "payment";
  title: string;
  body: string;
  at: string;
  read: boolean;
  href?: string;
  collectibleId?: string;
  collection?: string;
}

/**
 * What each thing in the Cash tab actually is.
 *
 * Four tickers sitting in a list look like four of the same kind of thing, and
 * they are not: one is the chain's own coin and pays for everything, one is a
 * dollar somebody else is holding for you, and two are tokens whose worth is
 * whatever the next person will pay. A wallet that shows a balance without
 * ever saying which of those it is has told you a number and nothing else.
 *
 * Kept short on purpose. This is a sheet somebody opens once.
 */

export interface AssetNote {
  /** One line, in the title of the sheet. */
  kind: string;
  /** What it is, and what it is for. */
  what: string;
  /** Who stands behind it, where anybody does. */
  issuer: string;
  /** The thing worth knowing before you hold a lot of it. */
  caution: string;
  /**
   * What holding it gets you, where it gets you anything.
   *
   * The reason somebody holds a community token is rarely the chart. Leading
   * with the market cap and burying the discount is describing the wrapper.
   */
  perk?: { body: string; label: string; href: string };
  /**
   * What a market page would print.
   *
   * Only where there are real figures to print. An invented market cap beside
   * a real one is the one kind of made-up number that actually misleads.
   */
  stats?: { label: string; value: string }[];
}

export const ASSET_NOTES: Record<string, AssetNote> = {
  bsv: {
    kind: "The chain's own coin",
    what: "Every collectible in this app is a satoshi of BSV with artwork inscribed onto it, and every transfer is paid for in the same coin. It is the one balance you cannot run to zero and still use the wallet.",
    issuer: "Nobody. It is mined, and the supply is fixed at twenty-one million.",
    caution:
      "The price moves. Holding a set you value in BSV means its value in pounds or dollars changes while you sleep.",
  },
  free: {
    kind: "A dollar somebody is holding",
    what: "A stablecoin: one token is meant to be worth one US dollar, and the issuer says it holds a dollar for every one in circulation. Useful for pricing a sale without taking a view on the chain's coin.",
    issuer: "Freedom Dollars, who publish what they hold.",
    caution:
      "Stable is a promise, not a property. It is worth a dollar for exactly as long as the issuer is good for it.",
  },
  fire: {
    kind: "A token",
    what: "A community token that trades on the same book as everything else here. People hold it because they are part of the thing it came out of, which is as good a reason as any.",
    issuer: "Its own project, minted on chain.",
    caution:
      "Thin. A token with few holders can move a long way on one sale, in both directions.",
  },
  nana: {
    kind: "GorillaPool's community token",
    what: "The token GorillaPool put out for the people who use it, traded on SweetSwap. Holding it is mostly about the discount rather than the chart.",
    issuer: "GorillaPool, who run the pool and the APIs it buys you cheaper access to.",
    caution:
      "The discount is the issuer's promise rather than a property of the token, and the market is thin enough that one sale moves the price. Treat the figure beside your balance as a guide.",
    perk: {
      body: "Redeem NANA for 6.9% off GorillaPool services, mining and API access included.",
      label: "Visit GorillaPool",
      href: "https://gorillapool.io",
    },
    stats: [
      { label: "Market cap", value: "$12.26M" },
      { label: "24h volume", value: "$584.64K" },
      { label: "Liquidity", value: "$820K" },
      { label: "Holders", value: "74,915" },
      { label: "Supply", value: "1B" },
      { label: "Issuer", value: "GorillaPool" },
    ],
  },
};

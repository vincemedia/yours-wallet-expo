/**
 * Websites you sign in to with a deck instead of a password.
 *
 * The site shows a code, the deck signs it with the identity key that never
 * leaves the phone, and the site checks the signature against the public key.
 * No password to leak, no account to make, and nothing on the other end that
 * can move a collectible.
 *
 * Marks rather than logos. Every one of these is somebody else's brand and we
 * hold artwork for none of them; an initial on the site's own colour is honest
 * where a borrowed favicon would be a guess.
 */

export interface Site {
  id: string;
  name: string;
  domain: string;
  /** The letter on the mark. */
  initial: string;
  /** The mark's ground. */
  color: string;
  /** What it can see once you are in. */
  sees: string;
  /** When this deck signed in, where it has. */
  since?: string;
}

export const SITES: Site[] = [
  {
    id: "onesat",
    name: "1Sat Market",
    domain: "1satordinals.com",
    initial: "1",
    color: "oklch(0.62 0.16 40)",
    sees: "Handle and picture",
    since: "2026-09-22T14:10:00Z",
  },
  {
    id: "twetch",
    name: "Twetch",
    domain: "twetch.com",
    initial: "T",
    color: "oklch(0.58 0.18 265)",
    sees: "Handle",
    since: "2026-08-04T09:30:00Z",
  },
  {
    id: "takeit",
    name: "Takeit",
    domain: "takeit.art",
    initial: "K",
    color: "oklch(0.60 0.17 330)",
    sees: "Handle and picture",
  },
  {
    id: "bsvradar",
    name: "BSV Radar",
    domain: "bsvradar.com",
    initial: "R",
    color: "oklch(0.55 0.18 240)",
    sees: "Handle",
  },
  {
    id: "gorillapool",
    name: "GorillaPool",
    domain: "gorillapool.io",
    initial: "G",
    color: "oklch(0.58 0.14 150)",
    sees: "Handle",
  },
];

export const siteById = new Map(SITES.map((site) => [site.id, site]));

/** Signed in out of the box, so the list on the settings screen is not empty. */
export const SEEDED_SIGN_INS = SITES.filter((site) => site.since).map((s) => s.id);

/**
 * Whichever site the demo code belongs to.
 *
 * The first one this deck is not already signed in to, so scanning always has
 * something to add. Falling back to the first, because a deck signed in
 * everywhere should still be able to show what the screen looks like.
 */
export function siteToSignIn(signedIn: string[]): Site {
  return SITES.find((site) => !signedIn.includes(site.id)) ?? SITES[0];
}

/**
 * What Yours takes for standing on the other side of a swap.
 *
 * A quarter of a percent, off the top of what is being converted, and shown
 * as its own line everywhere a swap is quoted. The alternative — quoting a
 * slightly worse rate and calling it the rate — is the industry habit and the
 * reason people check a wallet against a chart and then stop using it.
 *
 * It is also the only place in the app that charges for anything a collector
 * does with their collection. Cards, listings, follows and trades are free;
 * moving money is where this pays for itself.
 */
export const SPREAD = 0.0025;

export function spreadOn(grossUsd: number): { fee: number; net: number } {
  const fee = grossUsd * SPREAD;
  return { fee, net: grossUsd - fee };
}

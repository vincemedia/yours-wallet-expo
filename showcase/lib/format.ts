/**
 * Display formatting.
 *
 * Prices are quoted the way the market quotes them: BSV as the number that
 * matters, dollars underneath as the number you think in. Significant digits
 * rather than fixed decimals, because a floor spans 0.019 to 2.4 across these
 * sets and four decimal places on both ends is unreadable at either.
 */

const USD = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

/**
 * Compact numbers, written out by hand.
 *
 * `Intl` with `notation: "compact"` is not portable: Node's ICU renders 22032
 * as "22.0K" and Chrome's renders it as "22K", so a server-rendered total and
 * the client's first paint of the same number disagree and React throws the
 * whole tree away as a hydration error. The rule is four lines; the bug it
 * causes is invisible until a number happens to land in the range where the
 * two implementations differ.
 */
function compact(n: number): string {
  const sign = n < 0 ? "-" : "";
  const size = Math.abs(n);
  const [scale, suffix] =
    size >= 1e9
      ? [1e9, "B"]
      : size >= 1e6
        ? [1e6, "M"]
        : size >= 1e3
          ? [1e3, "K"]
          : [1, ""];
  // One decimal, and never a trailing zero: "1.0M" is a number pretending to
  // be more precise than it is. Below a thousand nothing is scaled, so a
  // fraction that got in there is kept rather than rounded to "1".
  const value = suffix
    ? (size / scale).toFixed(1).replace(/\.0$/, "")
    : String(Math.round(size * 10) / 10);
  return `${sign}${value}${suffix}`;
}

export function formatUsd(
  n: number,
  { compact: short = false, precise = false } = {},
): string {
  if (short && Math.abs(n) >= 10_000) return `$${compact(n)}`;
  // A token worth four thousandths of a cent still has to be readable when
  // you are holding the chart at that point, and "<$0.01" is not a price.
  if (precise && Math.abs(n) < 1 && n !== 0) {
    return `$${n.toPrecision(3).replace(/0+$/, "").replace(/\.$/, "")}`;
  }
  if (Math.abs(n) < 0.01 && n !== 0) return "<$0.01";
  return USD.format(n);
}

export function formatCompact(n: number): string {
  return compact(n);
}

/**
 * BSV to three significant-ish digits, never in exponent form.
 *
 * Anything that would round to nothing is shown as a bound rather than as zero.
 * Network fees here are six decimal places down, and printing them as "0" says
 * they are free, which is a different claim from "too small to write".
 */
export function formatBsv(n: number): string {
  if (n === 0) return "0";
  const abs = Math.abs(n);
  if (abs < 0.00001) return `${n < 0 ? "−" : ""}<0.00001`;
  const decimals = abs >= 100 ? 1 : abs >= 10 ? 2 : abs >= 1 ? 3 : abs >= 0.01 ? 4 : 5;
  return n.toFixed(decimals).replace(/\.?0+$/, "");
}

export function formatToken(n: number, decimals = 0): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: decimals,
  }).format(n);
}

export function formatPercent(fraction: number, { sign = true } = {}): string {
  const pct = fraction * 100;
  const body = `${Math.abs(pct) >= 10 ? Math.round(Math.abs(pct)) : Math.abs(pct).toFixed(1)}%`;
  if (!sign) return body;
  return `${pct >= 0 ? "+" : "−"}${body}`;
}

/** "2.4% of the set" — the number collectors actually read traits by. */
export function formatShare(share: number): string {
  const pct = share * 100;
  if (pct < 0.1) return "<0.1%";
  return `${pct < 10 ? pct.toFixed(1) : Math.round(pct)}%`;
}

const UNITS: [limit: number, divisor: number, unit: Intl.RelativeTimeFormatUnit][] = [
  [60, 1, "second"],
  [3600, 60, "minute"],
  [86400, 3600, "hour"],
  [604800, 86400, "day"],
  [2629800, 604800, "week"],
  [31557600, 2629800, "month"],
  [Infinity, 31557600, "year"],
];

const RELATIVE = typeof Intl.RelativeTimeFormat === "function" ? new Intl.RelativeTimeFormat("en", { numeric: "auto", style: "narrow" }) : undefined;

/** Compact relative time: "3h", "2d". Pass `long` for "3 hours ago". */
export function timeAgo(iso: string, { long = false, now = Date.now() } = {}): string {
  const seconds = (now - new Date(iso).getTime()) / 1000;
  const abs = Math.abs(seconds);
  for (const [limit, divisor, unit] of UNITS) {
    if (abs < limit) {
      const value = Math.round(seconds / divisor);
      if (long && RELATIVE) return RELATIVE.format(-value, unit);
      if (unit === "second") return "now";
      return `${Math.abs(value)}${unit[0] === "m" && unit === "month" ? "mo" : unit[0]}`;
    }
  }
  return "";
}

/**
 * Month names we own, rather than ones ICU lends us.
 *
 * `Intl.DateTimeFormat("en-GB", { month: "short" })` does not agree with
 * itself across engines: CLDR changed the British abbreviation for September
 * to "Sept", Node picked it up and WebKit has not, so a date in September
 * renders "30 Sept 2026" on the server and "30 Sep 2026" in iOS Safari. React
 * hydrates, finds the text different, and throws the whole subtree away to
 * re-render it — on the one screen that is nothing but dates.
 *
 * Twelve strings are cheaper than a dependency on which ICU a browser shipped.
 */
const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;

/** `30 Sep 2026`. Local time, like the formatter it replaced. */
export function formatDate(iso: string): string {
  const date = new Date(iso);
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** `1Jh4kTz…gF9pQ2` — long enough to recognise, short enough to sit in a row. */
export function shortAddress(address: string, lead = 6, tail = 6): string {
  if (address.length <= lead + tail + 1) return address;
  return `${address.slice(0, lead)}…${address.slice(-tail)}`;
}

/** `6e0474…29be0_0` for outpoints, which are longer still. */
export function shortOutpoint(outpoint: string): string {
  if (outpoint.startsWith("local:")) return outpoint.replace("local:", "");
  const [txid, vout] = outpoint.split("_");
  return `${txid.slice(0, 6)}…${txid.slice(-6)}${vout ? `_${vout}` : ""}`;
}

/** Ordinal suffix for ranks: 1st, 2nd, 3rd. */
export function ordinal(n: number): string {
  // Grouped, because a rank in a million is a number somebody has to read:
  // "324,219th" lands and "324219th" is a serial number.
  const digits = n.toLocaleString("en-US");
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${digits}th`;
  return `${digits}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

/**
 * How long ago a point on a chart was, in words.
 *
 * Shared because two charts that label the same series differently are two
 * charts people compare and mistrust.
 */
export function daysBack(n: number): string {
  if (n <= 0) return "today";
  if (n === 1) return "yesterday";
  if (n < 30) return `${n} days ago`;
  if (n < 365) return `${Math.round(n / 30)} months ago`;
  return "a year ago";
}

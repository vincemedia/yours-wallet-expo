/**
 * Deriving a readable interface from whatever colours a collectible happens to
 * contain.
 *
 * A collection or a card hands over two or three hex stops (extracted at build
 * time, see scripts/palette.mjs). From those we build a full token set —
 * ground, panels, ink, border, accent — and guarantee that the text on it meets
 * WCAG, whatever the artwork. 151 images is far too many to hand-check, and the
 * one thing worse than a flat interface is a beautiful one you cannot read.
 *
 * Two deliberate departures from a generic "theme from a colour" routine:
 *
 *  - The light/dark decision comes from the *app*, not the image. A pale card
 *    in dark mode produces a dark version of its colour, not a white screen.
 *    Anything else and scrolling a collection strobes.
 *  - Panels are settled into a luminance band rather than merely tinted.
 *    Mixing a fixed percentage toward black leaves a strong olive sitting at
 *    luminance 0.18 — white text on it is 4.6:1, and no amount of correcting
 *    the *ink* fixes a panel stranded in the middle of the range.
 */

export interface TintPalette {
  /** The ground the tinted region sits on. */
  background: string;
  /** Inset wells — search fields, segmented controls. */
  surface: string;
  /** Cards lifted off the ground. */
  raised: string;
  foreground: string;
  mutedForeground: string;
  border: string;
  /** The item's own colour, corrected until it works as a link or a chip. */
  accent: string;
  accentForeground: string;
  /** The raw stops, for washes and glows where legibility is not at stake. */
  gradient: string;
  /** Radial bloom behind a hero image. */
  glow: string;
  /** Top-to-bottom fade from the artwork's colour into the app ground. */
  hero: string;
  dark: boolean;
}

interface RGB {
  r: number;
  g: number;
  b: number;
}

function clamp255(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function parseHex(hex: string): RGB {
  const h = hex.replace("#", "").trim();
  const s = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return {
    r: parseInt(s.slice(0, 2), 16) || 0,
    g: parseInt(s.slice(2, 4), 16) || 0,
    b: parseInt(s.slice(4, 6), 16) || 0,
  };
}

function toHex({ r, g, b }: RGB): string {
  return "#" + [r, g, b].map((x) => clamp255(x).toString(16).padStart(2, "0")).join("");
}

/** Linear blend from `a` to `b` by `t` (0–1). */
function mix(a: string, b: string, t: number): string {
  const A = parseHex(a);
  const B = parseHex(b);
  return toHex({
    r: A.r + (B.r - A.r) * t,
    g: A.g + (B.g - A.g) * t,
    b: A.b + (B.b - A.b) * t,
  });
}

/** WCAG relative luminance (0–1). */
export function luminance(hex: string): number {
  const { r, g, b } = parseHex(hex);
  const f = (v: number): number => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

/** Best-contrast ink (near-black or white) for a given background. */
export function contrastText(hex: string): string {
  return luminance(hex) > 0.5 ? "#070A09" : "#ffffff";
}

export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Raw chroma — the span between the strongest and weakest channel.
 *
 * Deliberately not HSL saturation, which is a ratio and so reports a very dark
 * green (#011d01) as more saturated than a bright amber (#f0ab2f). By that
 * measure the near-black stop wins the accent slot on half these cards and the
 * chip disappears into the background.
 */
function chroma(hex: string): number {
  const { r, g, b } = parseHex(hex);
  return (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
}

function toHsl(hex: string): [number, number, number] {
  const { r, g, b } = parseHex(hex);
  const R = r / 255;
  const G = g / 255;
  const B = b / 255;
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === R) h = ((G - B) / d + (G < B ? 6 : 0)) / 6;
  else if (max === G) h = ((B - R) / d + 2) / 6;
  else h = ((R - G) / d + 4) / 6;
  return [h, s, l];
}

function fromHsl([h, s, l]: [number, number, number]): string {
  if (!s) {
    const v = l * 255;
    return toHex({ r: v, g: v, b: v });
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t: number): number => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  return toHex({
    r: channel(h + 1 / 3) * 255,
    g: channel(h) * 255,
    b: channel(h - 1 / 3) * 255,
  });
}

/**
 * Deepening a colour toward black also flattens it: twenty per cent of a soft
 * slate blue is indistinguishable from twenty per cent of grey. Saturation is
 * pushed up *before* the mix so the wash still reads as a colour at the
 * brightness the dark theme needs it to be.
 */
function saturate(hex: string, amount: number): string {
  const [h, s, l] = toHsl(hex);
  return fromHsl([h, Math.min(1, s * amount), l]);
}

interface Constraint {
  bg: string;
  target: number;
}

/** How far `color` falls short of its worst constraint (≥ 0 means all met). */
function shortfall(color: string, cs: Constraint[]): number {
  return cs.reduce(
    (min, c) => Math.min(min, contrastRatio(color, c.bg) - c.target),
    Infinity,
  );
}

/**
 * Nudge `color` toward black or white by the smallest amount that satisfies
 * *every* constraint at once, keeping as much of the original hue as legibility
 * allows.
 *
 * Correcting against one background at a time is the trap here: a light surface
 * pushes text darker, a dark one pushes it lighter, and applied in sequence the
 * last correction silently undoes the first. Both directions are tried against
 * the whole set, and the smaller correction wins.
 */
function ensureAgainst(color: string, cs: Constraint[]): string {
  if (shortfall(color, cs) >= 0) return color;

  let best = color;
  let bestScore = shortfall(color, cs);
  let bestBlend = Infinity;

  for (const toward of ["#000000", "#ffffff"]) {
    let lo = 0;
    let hi = 1;
    let found: string | null = null;
    for (let i = 0; i < 16; i += 1) {
      const t = (lo + hi) / 2;
      const c = mix(color, toward, t);
      if (shortfall(c, cs) >= 0) {
        found = c;
        hi = t;
      } else {
        lo = t;
      }
    }
    if (found) {
      if (hi < bestBlend) {
        best = found;
        bestBlend = hi;
      }
      continue;
    }
    if (bestBlend === Infinity) {
      const score = shortfall(toward, cs);
      if (score > bestScore) {
        best = toward;
        bestScore = score;
      }
    }
  }
  return best;
}

function on(bgs: string[], target: number): Constraint[] {
  return bgs.map((bg) => ({ bg, target }));
}

/*
 * Luminance a text-bearing panel has to stay within for a single ink to be
 * legible on all of them. Derived, not chosen: white clears 7:1 against
 * anything at or below 0.10, and near-black ink clears it against anything at
 * or above 0.40.
 */
const PANEL_MAX_DARK = 0.1;
const PANEL_MIN_LIGHT = 0.42;

/** Push a panel into its mode's band, keeping as much hue as that allows. */
function settlePanel(color: string, paper: string, dark: boolean): string {
  const inBand = (hex: string): boolean =>
    dark ? luminance(hex) <= PANEL_MAX_DARK : luminance(hex) >= PANEL_MIN_LIGHT;
  if (inBand(color)) return color;

  let lo = 0;
  let hi = 1;
  let best = paper;
  for (let i = 0; i < 16; i += 1) {
    const t = (lo + hi) / 2;
    const c = mix(color, paper, t);
    if (inBand(c)) {
      best = c;
      hi = t;
    } else {
      lo = t;
    }
  }
  return best;
}

function rgba(hex: string, a: number): string {
  const { r, g, b } = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

const BODY_CONTRAST = 7;
const MUTED_CONTRAST = 4.5;
const ACCENT_CONTRAST = 4.5;

export type TintMode = "dark" | "light";

export interface TintOptions {
  mode: TintMode;
  /**
   * How much of the artwork's colour reaches the interface, 0–1.
   *   1.0  a collectible's own detail view — the whole screen belongs to it
   *   0.6  a collection header
   *   0.3  a card in a grid, where twenty tints at once would be a riot
   */
  intensity?: number;
}

/**
 * Normalise to three stops so two tints can cross-fade: CSS only interpolates
 * gradients that share a stop count.
 */
export function tintStops(colors: string[]): [string, string, string] {
  const s = colors.filter(Boolean);
  if (!s.length) return ["#34D399", "#34D399", "#34D399"];
  const a = s[0];
  const b = s[1] ?? a;
  const c = s[2] ?? b;
  if (s.length === 1) return [a, a, a];
  if (s.length === 2) return [a, mix(a, b, 0.5), b];
  return [a, b, c];
}

export function tintGradient(colors: string[]): string {
  const [a, b, c] = tintStops(colors);
  return `linear-gradient(152deg, ${a} 0%, ${b} 48%, ${c} 100%)`;
}

export function deriveTint(colors: string[], opts: TintOptions): TintPalette {
  const stops = tintStops(colors);
  const dark = opts.mode === "dark";

  // The most chromatic stop, not the most common one: a card that is 80% matte
  // black and 12% acid green should chip in green.
  const vivid = [...stops].sort((a, b) => chroma(b) - chroma(a))[0] ?? stops[0];

  // Surfaces lean on the *defining* stop rather than the average of all three.
  // Averaging is what turns a slate-blue, a lime and a deep violet into mud:
  // three distinct hues cancel, and the whole screen goes grey. A quarter of
  // the vivid stop is folded in so the ground still knows what the picture is
  // about.
  const base = saturate(mix(stops[0], vivid, 0.25), dark ? 1.85 : 1.5);
  const intensity = Math.max(0, Math.min(1, opts.intensity ?? 1));

  const paper = dark ? "#010101" : "#ffffff";
  // More intensity means less paper in the mix, so more of the artwork's colour.
  const toward = (floor: number, ceiling: number) =>
    settlePanel(mix(base, paper, ceiling - (ceiling - floor) * intensity), paper, dark);

  /**
   * A set whose artwork is genuinely near-black (the Patent Fortress cards are
   * navy on black) derives a ground indistinguishable from the app's own. True
   * to the picture, invisible as a theme — so panels are floated off the floor
   * toward the vivid stop until the tint is at least perceptible.
   */
  const lift = (hex: string, floor: number): string => {
    if (!dark || luminance(hex) >= floor) return hex;
    let lo = 0;
    let hi = 1;
    let best = vivid;
    for (let i = 0; i < 14; i += 1) {
      const t = (lo + hi) / 2;
      const c = mix(hex, vivid, t);
      if (luminance(c) >= floor) {
        best = c;
        hi = t;
      } else {
        lo = t;
      }
    }
    return best;
  };

  const background = lift(dark ? toward(0.78, 0.97) : toward(0.8, 0.985), 0.011);
  const surface = lift(dark ? toward(0.7, 0.95) : toward(0.87, 0.99), 0.018);
  const raised = lift(dark ? toward(0.62, 0.93) : toward(0.93, 1), 0.028);

  const panels = [background, surface, raised];

  const foreground = ensureAgainst(contrastText(background), on(panels, BODY_CONTRAST));
  const mutedForeground = ensureAgainst(
    mix(foreground, surface, 0.46),
    on([surface, background], MUTED_CONTRAST),
  );

  const accent = ensureAgainst(vivid, on([surface, background], ACCENT_CONTRAST));

  return {
    background,
    surface,
    raised,
    foreground,
    mutedForeground,
    border: rgba(dark ? "#ffffff" : foreground, dark ? 0.09 : 0.12),
    accent,
    accentForeground: contrastText(accent),
    gradient: tintGradient(stops),
    glow: rgba(vivid, dark ? 0.42 : 0.3),
    hero: `linear-gradient(180deg, ${rgba(vivid, dark ? 0.55 : 0.4)} 0%, ${rgba(
      stops[2],
      dark ? 0.2 : 0.16,
    )} 42%, ${rgba(base, 0)} 78%)`,
    dark,
  };
}

/** Map a palette onto the CSS custom properties globals.css reads. */
export function tintVars(p: TintPalette): Record<string, string> {
  return {
    "--tint-bg": p.background,
    "--tint-surface": p.surface,
    "--tint-raised": p.raised,
    "--tint-foreground": p.foreground,
    "--tint-muted-foreground": p.mutedForeground,
    "--tint-border": p.border,
    "--tint-accent": p.accent,
    "--tint-accent-foreground": p.accentForeground,
    "--tint-gradient": p.gradient,
    "--tint-glow": p.glow,
    "--tint-hero": p.hero,
  };
}

/** Everything a derived tint owes its text, reported rather than assumed. */
export function tintContrast(colors: string[], opts: TintOptions) {
  const p = deriveTint(colors, opts);
  const panels = [p.background, p.surface, p.raised];
  return {
    body: Math.min(...panels.map((bg) => contrastRatio(p.foreground, bg))),
    muted: Math.min(
      contrastRatio(p.mutedForeground, p.surface),
      contrastRatio(p.mutedForeground, p.background),
    ),
    accent: Math.min(
      contrastRatio(p.accent, p.surface),
      contrastRatio(p.accent, p.background),
    ),
  };
}

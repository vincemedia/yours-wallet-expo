import { usd } from "./data/market";
import { valueOfIds } from "./portfolio";
import type { Trade, TradeCounter } from "./types";

/**
 * What a swap currently says, after however many rounds it has been through.
 *
 * A proposal used to be a fact: these items for those, this much on top, take
 * it or leave it. Real trades are not symmetrical and almost none of them are
 * right first time — two collections rarely mirror each other exactly, so most
 * matches are eighty per cent of a deal and the last twenty per cent is a
 * conversation. Without somewhere to have it, every one of those died quietly.
 *
 * So a trade is the opening terms plus a thread, and the terms in force are
 * whatever the last round said. Everything that reads a trade reads it through
 * here, because a card showing the original offer while the buttons answer the
 * latest one is worse than having no thread at all.
 */

/** How many rounds before it is take it or leave it. Two each. */
export const ROUNDS = 4;

export interface Terms {
  /** Items they are offering you. */
  theirs: string[];
  /** Items of yours they want. */
  yours: string[];
  /** Positive means they are adding BSV on top; negative means you are. */
  sweetener: number;
}

/** The terms in force: the last round, or the opening offer. */
export function termsOf(trade: Trade, thread: TradeCounter[] = []): Terms {
  const last = thread[thread.length - 1];
  if (last) return { theirs: last.theirs, yours: last.yours, sweetener: last.sweetener };
  return { theirs: trade.theirs, yours: trade.yours, sweetener: trade.sweetener };
}

/** Whose move it is. The opening offer counts as theirs when it came in. */
export function waitingOn(trade: Trade, thread: TradeCounter[] = []): "you" | "them" {
  const last = thread[thread.length - 1];
  if (last) return last.by === "you" ? "them" : "you";
  return trade.state === "incoming" ? "you" : "them";
}

/** Whether there is any room left to haggle. */
export function canCounter(thread: TradeCounter[] = []): boolean {
  return thread.length < ROUNDS;
}

/**
 * What the trade is worth to you, in BSV.
 *
 * Positive is in your favour. The sweetener is signed the way the data is
 * signed: above zero they are putting BSV in, below zero you are.
 */
export function balanceOf(terms: Terms): number {
  return (
    valueOfIds(terms.theirs).bsv + terms.sweetener - valueOfIds(terms.yours).bsv
  );
}

/** The same sum from where they are sitting. */
export function theirBalance(terms: Terms): number {
  return -balanceOf(terms);
}

/** The sweetener that would make it exactly even, rounded to something sayable. */
export function levelling(terms: Terms): number {
  const gap = valueOfIds(terms.yours).bsv - valueOfIds(terms.theirs).bsv;
  return Math.round(gap * 10_000) / 10_000;
}

/**
 * What they do with a counter, and why.
 *
 * A negotiation nobody answers is a form. The other side of every trade in
 * this prototype is a persona rather than a person, so the reply is a rule:
 * take anything that is not worse for them than level, haggle once over a
 * near miss by splitting the difference, and decline the rest. Deliberately
 * plain, because a counterparty that behaves unpredictably teaches nothing
 * about the screen it is being used to demonstrate.
 */
export function theirAnswer(
  terms: Terms,
  thread: TradeCounter[],
): { verdict: "accepted" | "declined" | "countered"; sweetener: number } {
  const theirs = theirBalance(terms);
  // A hair under level is still a yes: a trade that has to be exact is a trade
  // that never closes.
  if (theirs >= -0.004) return { verdict: "accepted", sweetener: terms.sweetener };
  // Close, and there is room left to say so.
  if (theirs > -0.09 && canCounter(thread)) {
    return {
      verdict: "countered",
      // Splitting what is between you, rounded the way a person would say it.
      sweetener: Math.round((terms.sweetener + theirs / 2) * 10_000) / 10_000,
    };
  }
  return { verdict: "declined", sweetener: terms.sweetener };
}

/** The balance as money, for the line nobody has to do arithmetic to read. */
export function balanceInUsd(terms: Terms): number {
  return usd(Math.abs(balanceOf(terms)));
}

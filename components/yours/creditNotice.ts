import { Transaction, type AtomicBEEF } from '@bsv/sdk'

type Listener = (sats: number) => void
const channels = new WeakMap<object, { listeners: Set<Listener>; seen: Set<string> }>()

// A new permissions manager is mounted for each wallet build. A credit from
// a previous deck or network must never appear on the current receive screen.
export function listenForCredits(wallet: object, listener: Listener) {
  const channel = channels.get(wallet) ?? { listeners: new Set<Listener>(), seen: new Set<string>() }
  channels.set(wallet, channel)
  channel.listeners.add(listener)
  return () => {
    channel.listeners.delete(listener)
  }
}

// Called after the wallet accepted an output, regardless of which inbox
// consumer won the race. Never trust a sender's claimed amount or break an ack.
export function notifyCredit(wallet: object, token: { transaction: AtomicBEEF; outputIndex?: number }) {
  const channel = channels.get(wallet)
  if (!channel?.listeners.size) return
  try {
    const tx = Transaction.fromAtomicBEEF(token.transaction)
    const index = token.outputIndex ?? 0
    const sats = tx.outputs[index]?.satoshis
    if (!sats || !Number.isSafeInteger(sats) || sats < 1) return
    const key = tx.id('hex') + '.' + index
    if (channel.seen.has(key)) return
    channel.seen.add(key)
    if (channel.seen.size > 256) channel.seen.delete(channel.seen.values().next().value!)
    for (const listener of channel.listeners) {
      try {
        listener(sats)
      } catch {
        /* A presentation failure cannot undo an accepted payment. */
      }
    }
  } catch {
    /* The local transaction history remains authoritative. */
  }
}

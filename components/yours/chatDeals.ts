import { isOpenKind, previewText, type ChatMessage, type Deal } from '@/showcase/lib/chat'
import { getCollectible } from '@/showcase/lib/data/collections'
import { quote } from '@/showcase/lib/data/fees'
import { askingPrice } from '@/showcase/lib/data/market'
import { rng } from '@/showcase/lib/rng'
import type { Session } from './demo'
import type { Sample } from './play'
import { unitsFor } from './payments'

type Transfer = { give: string[]; take: string[]; amount: number }
const exact = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 8 }) + ' BSV'
const names = (ids: string[]) => ids.map(id => getCollectible(id)?.name).join(', ')

// A deal is written from its sender's point of view. A sale and a bid
// describe opposite sides of the same exchange.
export function transferFor(deal: Deal, fromMe: boolean): Transfer | undefined {
  const { kind, bsv, collectibleId: id } = deal
  if (kind === 'swap') {
    const { mine = [], theirs = [] } = deal
    const both = [...mine, ...theirs]
    if (
      !mine.length ||
      !theirs.length ||
      new Set(both).size !== both.length ||
      !both.every(id => id && getCollectible(id)) ||
      bsv
    )
      return
    return { give: fromMe ? mine : theirs, take: fromMe ? theirs : mine, amount: 0 }
  }
  if (kind === 'gift')
    return id && getCollectible(id) && !bsv
      ? { give: fromMe ? [id] : [], take: fromMe ? [] : [id], amount: 0 }
      : undefined
  if (!bsv || !unitsFor(bsv)) return
  if (kind === 'ask' || kind === 'paid') return { give: [], take: [], amount: (kind === 'ask') === fromMe ? bsv : -bsv }
  if (!id) return
  const item = getCollectible(id)
  if (!item) return
  const proceeds = Math.round(quote(bsv, item.collection).proceeds * 1e8) / 1e8
  if (proceeds <= 0) return
  return (kind === 'sale') === fromMe
    ? { give: [id], take: [], amount: proceeds }
    : { give: [], take: [id], amount: -bsv }
}

export function dealProblem(deck: Sample, transfer?: Transfer) {
  if (!transfer) return 'Check the cards and price after fees.'
  if (transfer.give.some(id => !deck.owns.includes(id))) return 'You no longer hold this card.'
  if (transfer.take.some(id => deck.owns.includes(id) || deck.packs.includes(id)))
    return 'This deck already has that card.'
  const current = deck.coins.find(c => c.id === 'bsv')!.balance
  if (-transfer.amount > current) return 'Insufficient BSV balance.'
  // A reply must always be resolvable. An unrepresentable credit would
  // otherwise leave this offer pending and block subsequent replies.
  if (!Number.isSafeInteger(Math.round(current * 1e8) + Math.round(transfer.amount * 1e8)))
    return 'Amount is too large.'
}

export function dealDescription(deal: Deal, fromMe: boolean, review = false) {
  const transfer = transferFor(deal, fromMe)
  if (!transfer) return 'Unavailable deal'
  const { give, take, amount } = transfer
  const value = exact(Math.abs(amount))
  switch (deal.kind) {
    case 'swap':
      return 'Give ' + names(give) + ' for ' + names(take)
    case 'gift':
      return (review ? 'Gift ' : fromMe ? 'Gift sent · ' : 'Gift received · ') + names([...give, ...take])
    case 'paid':
      return (review ? 'Send ' : fromMe ? 'Sent ' : 'Received ') + value
    case 'ask':
      return fromMe ? 'Request ' + value : 'Request to pay ' + value
    default:
      return give.length
        ? 'Sell ' + names(give) + ' for ' + exact(deal.bsv!) + ' · Receive ' + value + ' after fees'
        : 'Buy ' + names(take) + ' for ' + value
  }
}

export function conversationPreview(message?: ChatMessage) {
  return message?.deal ? dealDescription(message.deal, message.from === 'me') : previewText(message)
}

// Match the sample collectors' thresholds and repeatable response timing.
export function agrees(deal: Deal, id: string) {
  const worth = (ids: string[]) => ids.reduce((sum, key) => sum + askingPrice(getCollectible(key)!), 0)
  switch (deal.kind) {
    case 'ask':
      return deal.bsv! <= 0.02 || rng('chat-reply:' + id).next() < 0.5
    case 'sale':
      return deal.bsv! <= worth([deal.collectibleId!]) * 1.08
    case 'bid':
      return deal.bsv! >= worth([deal.collectibleId!]) * 0.92
    case 'swap':
      return worth(deal.mine!) >= worth(deal.theirs!) * 0.8
    default:
      return false
  }
}
export function nextReply(session: Session) {
  let first: { deck: string; thread: string; id: string; due: number } | undefined
  for (const deck of session.decks)
    for (const thread of deck.messages)
      for (const m of thread.messages) {
        if (m.from !== 'me' || !m.deal || !isOpenKind(m.deal.kind) || deck.decisions[m.id]) continue
        const rand = rng('chat-reply:' + m.id)
        rand.next()
        const due = Date.parse(m.at) + 2200 + rand.int(200, 1400)
        if (Number.isFinite(due) && (!first || due < first.due))
          first = { deck: deck.id, thread: thread.handle, id: m.id, due }
      }
  return first
}

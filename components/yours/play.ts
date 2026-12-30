import { agrees, dealProblem, transferFor } from './chatDeals'
import { inboxFor } from './inbox'
import { accountById } from '@/showcase/lib/data/accounts'
import { isOpenKind, preview, seededThreads, type ChatMessage, type Thread, type DealState } from '@/showcase/lib/chat'
import { getCollectible, getCollection } from '@/showcase/lib/data/collections'
import {
  SLOTS,
  roomIn,
  priceInBsv,
  priceOf,
  DURATIONS,
  type Sponsorship,
  type SlotKind
} from '@/showcase/lib/data/slots'
import { SWAP_FEE_BSV, drawFor } from '@/showcase/lib/data/blind'
import { seededRedemption } from '@/showcase/lib/redeem'
import { tradesFor } from '@/showcase/lib/data/trades'
import { canCounter, theirAnswer, termsOf, waitingOn } from '@/showcase/lib/trade-terms'
import { itemOffers, collectionOffers, isListed, listingPrice } from '@/showcase/lib/data/market'
import { quote } from '@/showcase/lib/data/fees'
import type { TradeCounter, Trade } from '@/showcase/lib/types'
import type { Standing } from '@/showcase/lib/standing'
import { unitsFor } from './payments'
import type { Session } from './demo'

type Launch = {
  name: string
  description: string
  supply: number
  price: number
  royalty: number
  allowlist: boolean
  cover: string
}
export function extras(blurb = '') {
  return {
    blurb,
    highlights: [] as string[],
    finish: 'Gloss',
    hidden: [] as string[],
    redeemed: {} as Record<string, string>,
    read: [] as string[],
    alerts: false,
    launches: [] as Launch[],
    sponsors: [] as Sponsorship[],
    limits: [] as Standing[],
    rounds: {} as Record<string, TradeCounter[]>,
    messages: [] as Thread[],
    lastSeen: {} as Record<string, string>,
    decisions: {} as Record<string, DealState>,
    proposals: [] as Trade[],
    swapCount: 0,
    boosters: [] as { id: string; cards: string[]; opened: boolean }[],
    giftNotes: {} as Record<string, string>,
    forTrade: [] as string[],
    tips: true
  }
}
export type Sample = Session['decks'][number]
export type Play =
  | {
      kind:
        | 'highlight'
        | 'finish'
        | 'profile'
        | 'hide'
        | 'read'
        | 'adjust'
        | 'alerts'
        | 'tips'
        | 'tradeFolder'
        | 'removeLimit'
        | 'dismissBid'
      id: string
    }
  | { kind: 'redeem'; id: string; size?: string }
  | { kind: 'launch'; id: string; drop: Launch }
  | { kind: 'sponsor'; id: string; slot: SlotKind; days: number; headline: string }
  | { kind: 'limit'; id: string; ceiling: number; bid: boolean; scope: 'item' | 'set' }
  | { kind: 'blind'; id: string }
  | { kind: 'bundle' | 'sellBids'; id: string; ids: string[] }
  | { kind: 'sellSet'; id: string }
  | { kind: 'counter'; id: string; sweetener: number; note: string }
  | { kind: 'proposal'; id: string; trade: Trade }
  | { kind: 'message'; id: string; name: string; message: ChatMessage }
  | { kind: 'seen'; id: string; messageId: string }
  | { kind: 'reply'; id: string; thread: string; deck: string }
  | { kind: 'decision'; id: string; thread: string; choice: 'accepted' | 'declined' | 'withdrawn' }

const seeds = new Map<string, Thread[]>()
export function threads(deck: Sample) {
  if (!seeds.has(deck.id) && !deck.id.startsWith('demo-'))
    seeds.set(deck.id, seededThreads(accountById.get(deck.id)?.owns ?? []))
  return [
    ...deck.messages,
    ...(seeds.get(deck.id) ?? []).filter(t => !deck.messages.some(m => m.handle === t.handle))
  ].sort((a, b) => (preview(b)?.at ?? '').localeCompare(preview(a)?.at ?? ''))
}
export function unreadChat(deck: Sample, t: Thread) {
  const last = preview(t)
  return !!last && last.from !== 'me' && last.id !== deck.lastSeen[t.handle]
}
export function trades(deck: Sample) {
  return [...deck.proposals, ...tradesFor(deck.id)]
}
export function draw(deck: Sample, id: string) {
  const item = getCollectible(id)
  return item && deck.owns.includes(id)
    ? drawFor(item, new Set([...deck.owns, ...deck.packs]), deck.swapCount)
    : undefined
}
const valid = (v: number) => Number.isSafeInteger(Math.round(v * 1e8)) && Math.round(v * 1e8) > 0
function toggle(list: string[], id: string) {
  return list.includes(id) ? list.filter(x => x !== id) : [...list, id]
}

// Changes accumulate on a copy. The caller commits inventory and the satoshi
// debit together, or drops both when any check fails.
export function play(
  deck: Sample,
  a: Play
): { title?: string; amount?: number; received?: string; direction?: number; detail?: string } | undefined {
  const { id, kind } = a
  const item = getCollectible(id)
  const has = (i: string) => deck.owns.includes(i)
  const give = (ids: string[]) => {
    deck.owns = deck.owns.filter(i => !ids.includes(i))
  }
  const take = (ids: string[]) => {
    deck.owns = Array.from(new Set([...deck.owns, ...ids]))
  }
  const validExtra = (amount: number) =>
    amount === 0 || (!!unitsFor(Math.abs(amount)) && -amount <= deck.coins.find(c => c.id === 'bsv')!.balance)
  const now = new Date().toISOString()
  switch (kind) {
    case 'highlight':
      if (!has(id) || (!deck.highlights.includes(id) && deck.highlights.length >= 9)) return
      deck.highlights = toggle(deck.highlights, id)
      return {}
    case 'finish':
      deck.finish = id
      return {}
    case 'profile':
      deck.blurb = id.trim().slice(0, 200)
      return {}
    case 'hide':
      if (!getCollection(id)) return
      if (!deck.hidden.includes(id)) deck.watching = deck.watching.filter(slug => slug !== id)
      deck.hidden = toggle(deck.hidden, id)
      return {}
    case 'tradeFolder':
      if (!Object.hasOwn(deck.folders, id)) return
      deck.forTrade = toggle(deck.forTrade, id)
      return {}
    case 'tips':
      deck.tips = !deck.tips
      return {}
    case 'adjust':
      return id === '10' || id === '-10' ? { amount: Number(id), title: 'Demo balance adjustment' } : undefined
    case 'alerts':
      deck.alerts = !deck.alerts
      return {}
    case 'read': {
      const notices = inboxFor(deck)
      if (id !== 'all' && !notices.some(n => n.id === id)) return
      const ids = id === 'all' ? notices.map(n => n.id) : [id]
      deck.read = [...new Set([...deck.read, ...ids])]
      return {}
    }
    case 'dismissBid':
      deck.closed = [...deck.closed, 'bid:' + id]
      return {}
    case 'redeem': {
      if (!item || !has(id) || deck.redeemed[id]) return
      if (
        item.physical
          ? !a.size || !item.physical.sizes.includes(a.size) || seededRedemption(item)
          : item.status !== 'valid'
      )
        return
      deck.redeemed = { ...deck.redeemed, [id]: [a.size, now.slice(0, 10)].filter(Boolean).join(' · ') }
      return { title: 'Redeemed ' + item.name }
    }
    case 'blind': {
      const result = draw(deck, id)
      if (!result) return
      give([id])
      take([result.id])
      deck.swapCount++
      return { title: 'Blind swap · ' + result.name, amount: -SWAP_FEE_BSV, received: result.id }
    }
    case 'launch': {
      const d = a.drop
      if (
        !d.name.trim() ||
        !getCollectible(d.cover) ||
        !unitsFor(d.price) ||
        !Number.isInteger(d.supply) ||
        d.supply < 1 ||
        d.supply > 1000000 ||
        !Number.isFinite(d.royalty) ||
        d.royalty < 0 ||
        d.royalty > 100 ||
        deck.launches.some(x => x.name === d.name)
      )
        return
      deck.launches = [d, ...deck.launches]
      return { title: 'Launched ' + d.name }
    }
    case 'sponsor': {
      if (
        !SLOTS[a.slot] ||
        !DURATIONS.some(d => d.days === a.days) ||
        !roomIn(a.slot, deck.sponsors) ||
        !deck.owns.some(i => getCollectible(i)?.collection === id)
      )
        return
      const usd = priceOf(a.slot, a.days)
      deck.sponsors = [
        ...deck.sponsors,
        { id: now, collection: id, kind: a.slot, by: deck.handle, days: a.days, since: now, usd, headline: a.headline }
      ]
      return { amount: -priceInBsv(usd), title: 'Promoted ' + getCollection(id)?.name }
    }
    case 'removeLimit':
      deck.limits = deck.limits.filter(l => l.id !== id)
      return {}
    case 'limit': {
      if (
        !unitsFor(a.ceiling) ||
        (a.scope === 'item' ? !item || has(id) || deck.packs.includes(id) : !getCollection(id))
      )
        return
      const key = a.scope + ':' + id
      deck.limits = [
        { id: key, kind: a.scope, target: id, bid: a.bid, ceiling: a.ceiling, at: now },
        ...deck.limits.filter(l => l.id !== key)
      ]
      if (a.scope === 'item' && !deck.wants.includes(id)) deck.wants = [...deck.wants, id]
      return {}
    }
    case 'bundle':
    case 'sellBids': {
      if (!a.ids.length || new Set(a.ids).size !== a.ids.length) return
      let amount = 0
      for (const key of a.ids) {
        const c = getCollectible(key)
        if (!c || deck.packs.includes(key)) return
        if (kind === 'bundle') {
          if (has(key) || !isListed(c)) return
          amount -= Math.round(quote(listingPrice(c), c.collection, deck.tips).total * 1e8)
        } else {
          const bid = itemOffers(key)[0]
          if (!has(key) || !bid || deck.closed.includes('bid:' + key)) return
          const proceeds = quote(bid.price, c.collection).proceeds
          if (!valid(proceeds)) return
          amount += Math.round(proceeds * 1e8)
        }
      }
      if (kind === 'bundle') take(a.ids)
      else {
        give(a.ids)
        deck.closed = [...deck.closed, ...a.ids.map(i => 'bid:' + i)]
      }
      return { amount: amount / 1e8, title: (kind === 'bundle' ? 'Bought ' : 'Sold ') + a.ids.length + ' cards' }
    }
    case 'sellSet': {
      if (!item || !has(id)) return
      const best = collectionOffers(item.collection)[0]
      if (!best) return
      const amount = quote(best.price, item.collection).proceeds
      if (!valid(amount)) return
      give([id])
      return { amount, title: 'Sold ' + item.name + ' to ' + best.from }
    }
    case 'proposal': {
      const t = a.trade
      if (
        !t.yours.length ||
        !t.theirs.length ||
        !t.yours.every(has) ||
        !t.theirs.every(i => getCollectible(i) && !has(i) && !deck.packs.includes(i)) ||
        !validExtra(t.sweetener) ||
        t.state !== 'outgoing' ||
        trades(deck).some(x => x.id === t.id)
      )
        return
      deck.proposals = [t, ...deck.proposals]
      return { title: 'Proposed trade with ' + t.counterparty }
    }
    case 'counter': {
      const t = trades(deck).find(x => x.id === id)
      const prior = deck.rounds[id] ?? []
      if (
        !t ||
        deck.closed.includes(id) ||
        !canCounter(prior) ||
        waitingOn(t, prior) !== 'you' ||
        !validExtra(a.sweetener)
      )
        return
      const terms = { ...termsOf(t, prior), sweetener: a.sweetener }
      if (!terms.yours.every(has) || terms.theirs.some(i => has(i) || deck.packs.includes(i))) return
      const sent: TradeCounter = { ...terms, at: now, id: now, by: 'you', note: a.note }
      const chain = [...prior, sent]
      const answer = theirAnswer(terms, chain)
      if (answer.verdict === 'countered')
        chain.push({ ...sent, by: 'them', id: now + '-reply', note: 'How about this?', sweetener: answer.sweetener })
      else deck.closed = [...deck.closed, id]
      deck.rounds = { ...deck.rounds, [id]: chain }
      if (answer.verdict === 'accepted') {
        give(terms.yours)
        take(terms.theirs)
      }
      return {
        title: 'Counter ' + answer.verdict + ' · ' + t.counterparty,
        amount: answer.verdict === 'accepted' ? terms.sweetener : 0
      }
    }
    case 'seen': {
      const t = threads(deck).find(t => t.handle === id)
      if (!t || !unreadChat(deck, t) || preview(t)?.id !== a.messageId) return
      deck.lastSeen = { ...deck.lastSeen, [id]: a.messageId }
      return {}
    }
    case 'message': {
      // Start the response window on confirmation, even after a long review.
      const m = { ...a.message, at: now }
      const existing = threads(deck).find(t => t.handle === id)
      if (
        !id ||
        m.from !== 'me' ||
        (!m.text?.trim() && !m.collectibleId && !m.deal) ||
        existing?.messages.some(x => x.id === m.id)
      )
        return
      const d = m.deal
      if (m.collectibleId && !has(m.collectibleId)) return
      const transfer = d && transferFor(d, true)
      if (d && dealProblem(deck, transfer)) return
      deck.messages = [
        { handle: id, name: a.name, messages: [...(existing?.messages ?? []), m] },
        ...deck.messages.filter(t => t.handle !== id)
      ]
      if (!d || !transfer || isOpenKind(d.kind)) return {}
      give(transfer.give)
      return {
        title: 'Sent to ' + a.name,
        amount: transfer.amount,
        received: transfer.give[0],
        direction: -1,
        detail: d.kind === 'gift' ? 'Gift in chat' : 'Payment in chat'
      }
    }
    case 'reply':
    case 'decision': {
      const thread = threads(deck).find(t => t.handle === a.thread)
      const m = thread?.messages.find(x => x.id === id)
      const d = m?.deal
      if (!thread || !m || !d || !isOpenKind(d.kind) || deck.decisions[id]) return
      const fromMe = m.from === 'me'
      const transfer = transferFor(d, fromMe)
      const problem = dealProblem(deck, transfer)
      let accepted = false
      if (a.kind === 'reply') {
        if (!fromMe || deck.id !== a.deck) return
        accepted = !problem && agrees(d, id)
        const reply: ChatMessage = {
          id: 'reply-' + id,
          at: now,
          from: thread.handle,
          text: problem
            ? 'This offer is no longer available.'
            : accepted
              ? 'Agreed. Deal settled.'
              : 'I’ll pass this time.'
        }
        deck.messages = [
          { ...thread, messages: [...thread.messages, reply] },
          ...deck.messages.filter(t => t !== thread)
        ]
        deck.decisions = { ...deck.decisions, [id]: accepted ? 'accepted' : 'declined' }
      } else {
        if (fromMe !== (a.choice === 'withdrawn')) return
        accepted = a.choice === 'accepted'
        if (accepted && problem) return
        deck.decisions = { ...deck.decisions, [id]: a.choice }
      }
      if (!accepted || !transfer) return {}
      give(transfer.give)
      take(transfer.take)
      return {
        title:
          (d.kind === 'ask'
            ? fromMe
              ? 'Payment from '
              : 'Payment to '
            : d.kind === 'swap'
              ? 'Swap with '
              : transfer.give.length
                ? 'Sold to '
                : 'Bought from ') + thread.name,
        amount: transfer.amount,
        received: transfer.take[0] ?? transfer.give[0],
        detail: 'Settled in chat',
        direction: Math.sign(transfer.amount)
      }
    }
  }
}

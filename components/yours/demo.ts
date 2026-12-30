import { activityFor } from '@/showcase/lib/data/activity'
import { sampleValue } from './records'
import { swapQuote, unitsFor, destination, newHandle, availableHandle } from './payments'
import { SITES, SEEDED_SIGN_INS } from '@/showcase/lib/data/sign-ins'
import { deckWants } from '@/showcase/lib/data/wants'
import { accountById, accounts, defaultAccountId, deckName } from '@/showcase/lib/data/accounts'
import { allCollectibles, getCollectible, getCollection } from '@/showcase/lib/data/collections'
import { sealedIds } from '@/showcase/lib/data/parcels'
import { liveDrop, openPack } from '@/showcase/lib/data/launchpad'
import { isListed, listingPrice, itemOffers } from '@/showcase/lib/data/market'
import { extras, play, trades, type Play } from './play'
import { termsOf } from '@/showcase/lib/trade-terms'
import { quote } from '@/showcase/lib/data/fees'
import type { Collectible } from '@/showcase/lib/types'
import type { Activity, Card } from './model'

// Only the demo mounts this ledger. No wallet, key, storage, network or signing dependency.
export function sampleCard(item: Collectible): Card {
  return {
    id: item.id,
    name: item.name,
    group: item.collection,
    set: getCollection(item.collection)?.name ?? item.collection,
    traits: item.traits.map(t => [t.name, String(t.value)]),
    colors: item.palette.stops,
    image: item.image,
    thumb: item.thumb,
    shape: item.width / item.height,
    rank: item.rank,
    rarity: item.rarityLabel ?? undefined
  }
}
export const catalogue = allCollectibles.map(sampleCard)
const cardsById = new Map(catalogue.map(c => [c.id, c]))
export function cardById(id?: string) {
  if (!id) return
  const cached = cardsById.get(id)
  if (cached) return cached
  // Some sets generate additional items on demand outside the bundled catalogue.
  const item = getCollectible(id)
  return item && sampleCard(item)
}

export function demoSession() {
  const packs = sealedIds()
  return {
    active: defaultAccountId,
    decks: accounts.map(a => ({
      ...extras(a.blurb),
      id: a.id,
      name: a.name,
      handle: a.handle,
      avatar: a.avatarItem,
      coins: a.assets.map(c => ({ ...c })),
      owns: [...a.owns],
      packs: [...packs[a.id]],
      events: [] as Activity[],
      listings: {} as Record<string, number>,
      offers: {} as Record<string, number>,
      closed: [] as string[],
      following: [] as string[],
      signedIn: [...SEEDED_SIGN_INS],
      folders: {} as Record<string, string[]>,
      wants: [...deckWants(a.id)],
      watching: [...a.watching]
    }))
  }
}
export type Session = ReturnType<typeof demoSession>
// Fast Refresh can retain an in-memory deck from before a new demo feature
// was added. Fill only missing fields, using fresh arrays for each deck.
const extraKeys = Object.keys(extras()) as (keyof ReturnType<typeof extras>)[]
export function withDemoDefaults(session: Session): Session {
  const needsDefaults = (deck: Session['decks'][number]) => extraKeys.some(key => deck[key] == null)
  if (!session.decks.some(needsDefaults)) return session
  return {
    ...session,
    decks: session.decks.map(deck => {
      if (!needsDefaults(deck)) return deck
      const defaults = extras(accountById.get(deck.id)?.blurb)
      const missing = extraKeys.filter(key => deck[key] == null).map(key => [key, defaults[key]])
      return { ...deck, ...Object.fromEntries(missing) }
    })
  }
}

// The surprise is part of the gift. Keep titles, search and exports sealed
// until the recipient opens this particular delivery.
export function demoActivity(account: Session['decks'][number]): Activity[] {
  return [
    ...account.events,
    ...activityFor(account.id).map(a => {
      const id = a.collectibleId
      const sealed =
        id && a.id.startsWith('parcel_') && account.packs.includes(id) && !account.events.some(e => e.packId === id)
      return {
        id: a.id,
        at: a.at,
        note: a.message ?? a.note,
        ...sampleValue(a),
        cardId: sealed ? undefined : id,
        packId: sealed ? id : undefined,
        text: sealed
          ? 'A pack, unopened'
          : ((id ? cardById(id)?.name : undefined) ?? a.note ?? a.counterparty ?? a.kind),
        detail: [a.kind, a.counterparty, a.at.slice(0, 10)].filter(Boolean).join(' · ')
      }
    })
  ]
}

export const cardsPerPack = liveDrop.pack!.cards
export const packCost = (quantity: number) => Math.round(liveDrop.price * 1e8) * quantity
export const packsLeft = (state: Session) =>
  Math.max(0, liveDrop.supply - liveDrop.minted - state.decks.reduce((n, d) => n + d.boosters.length, 0))

export type DemoAction =
  | Play
  | { kind: 'swap'; id: string; target: string; amount: number }
  | { kind: 'switch' | 'create' | 'rename' | 'want' | 'watch' | 'site' | 'avatar'; id: string }
  | { kind: 'folders'; id: string; folders: Record<string, string[]>; rename?: { from: string; to: string } }
  | { kind: 'handle'; id: string; term: 'monthly' | 'yearly' }
  | { kind: 'mint'; id: string; quantity?: number }
  | { kind: 'openBooster' | 'open' | 'buy' | 'sell' | 'burn' | 'accept' | 'decline' | 'follow' | 'cancel'; id: string }
  | { kind: 'list' | 'offer'; id: string; price: number }
  | { kind: 'send'; id: string; recipient: string; amount?: number; wrap?: boolean; note?: string }
export function updateDemo(input: Session, action: DemoAction): Session {
  const state = withDemoDefaults(input)
  const next = reduceDemo(state, action)
  return next === state ? input : next
}

function reduceDemo(state: Session, action: DemoAction): Session {
  const { kind, id } = action
  const deck = state.decks.find(d => d.id === (action.kind === 'reply' ? action.deck : state.active))
  if (!deck) return state
  if (kind === 'switch') return state.decks.some(d => d.id === id) ? { ...state, active: id } : state
  if (kind === 'create') {
    const name = deckName(id)
    if (!name || state.decks.some(d => [d.name, d.id].some(n => n.toLowerCase() === name.toLowerCase()))) return state
    const handle = newHandle(name, state.decks)
    const fresh = {
      ...deck,
      ...extras(),
      id: 'demo-' + state.decks.length,
      name,
      handle,
      avatar: undefined,
      coins: deck.coins.filter(c => c.id === 'bsv' || c.id === 'free').map(c => ({ ...c, balance: 0, change24h: 0 })),
      owns: [],
      packs: [],
      events: [],
      listings: {},
      offers: {},
      closed: [],
      following: [],
      signedIn: [],
      folders: {},
      wants: [],
      watching: []
    }
    return { active: fresh.id, decks: [...state.decks, fresh] }
  }
  const item = getCollectible(id)
  const owns = deck.owns.includes(id)
  const next = { ...deck, listings: { ...deck.listings }, offers: { ...deck.offers } }
  let direction: number | undefined
  let received: string | undefined
  let credit: Activity['credit']
  let amount = 0
  let asset = 'bsv'
  let title = item?.name ?? ''
  let recipient: string | undefined
  let detail: string = kind
  const replace = () => ({ ...state, decks: state.decks.map(d => (d === deck ? next : d)) })
  if (kind === 'folders') {
    if (action.id !== deck.id) return state
    next.folders = action.folders
    next.forTrade = deck.forTrade
      .map(n => (action.rename?.from === n ? action.rename.to : n))
      .filter(n => Object.hasOwn(next.folders, n))
    return replace()
  }
  if (kind === 'rename' || kind === 'avatar') {
    if (
      kind === 'rename' &&
      deckName(id) &&
      !state.decks.some(d => d !== deck && [d.name, d.id].some(n => n.toLowerCase() === deckName(id).toLowerCase()))
    )
      next.name = deckName(id)
    else if (kind === 'avatar' && owns) next.avatar = id
    else return state
    return replace()
  }
  if (kind === 'want' || kind === 'watch' || kind === 'site') {
    if (
      (kind === 'want' && !item) ||
      (kind === 'watch' && !getCollection(id)) ||
      (kind === 'site' && !SITES.some(s => s.id === id))
    )
      return state
    if (kind === 'watch' && !deck.watching.includes(id)) next.hidden = deck.hidden.filter(slug => slug !== id)
    const field = kind === 'site' ? 'signedIn' : kind === 'want' ? 'wants' : 'watching'
    next[field] = deck[field].includes(id) ? deck[field].filter(x => x !== id) : [...deck[field], id]
    return replace()
  }
  if (kind === 'handle') {
    const result = availableHandle(id, state.decks, state.active)
    if (!result.ok) return state
    next.handle = result.name + '@yours.org'
    amount = -result[action.term] / deck.coins.find(c => c.id === 'bsv')!.price
    title = next.handle + ' · ' + action.term
  } else if (kind === 'swap') {
    const from = deck.coins.find(c => c.id === id)
    const to = deck.coins.find(c => c.id === action.target)
    if (!from || !to) return state
    const quote = swapQuote(from, to, action.amount)
    if (!quote) return state
    asset = id
    amount = -action.amount
    credit = { amount: quote.received, assetId: to.id }
    title = from.ticker + ' → ' + to.ticker
    next.coins = deck.coins.map(c => (c === to ? { ...to, balance: quote.balance } : c))
  } else if (kind === 'open') {
    if (!deck.packs.includes(id) || !item) return state
    next.packs = deck.packs.filter(p => p !== id)
    next.events = deck.events.map(e => (e.packId === id ? { ...e, cardId: id, packId: undefined, text: item.name } : e))
    next.giftNotes = { ...deck.giftNotes }
    delete next.giftNotes[id]
    next.owns = [...new Set([...deck.owns, id])]
  } else if (kind === 'mint') {
    if (deck.closed.includes(id) || !id.startsWith('mint-')) return state
    const quantity = action.quantity ?? 1
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > Math.min(10, packsLeft(state))) return state
    // Draw once, before charging. A closed inspector leaves any unopened packs
    // in the purchasing deck, with exactly the same contents on the next visit.
    const boosters = Array.from({ length: quantity }, (_, index) => {
      const key = index === 0 ? id : id + ':' + index
      return { id: key, cards: openPack(key, cardsPerPack), opened: false }
    })
    if (
      boosters.some(
        b => deck.closed.includes(b.id) || b.cards.length !== cardsPerPack || b.cards.some(i => !getCollectible(i))
      )
    )
      return state
    amount = -packCost(quantity) / 1e8
    next.closed = [...deck.closed, ...boosters.map(b => b.id)]
    next.boosters = [...boosters, ...deck.boosters]
    title = liveDrop.name + (quantity > 1 ? ' × ' + quantity : '')
  } else if (kind === 'openBooster') {
    const pack = deck.boosters.find(b => b.id === id && !b.opened)
    if (!pack) return state
    next.boosters = deck.boosters.map(b => (b === pack ? { ...b, opened: true } : b))
    next.owns = [...new Set([...deck.owns, ...pack.cards])]
    title = 'Opened ' + liveDrop.name
  } else if (kind === 'buy') {
    if (!item || owns || deck.packs.includes(id) || !isListed(item)) return state
    amount = -quote(listingPrice(item), item.collection, deck.tips).total
    next.owns = [...deck.owns, id]
    delete next.offers[id]
  } else if (kind === 'sell' || kind === 'burn') {
    if (!item || !owns) return state
    if (kind === 'sell') {
      const bid = itemOffers(id)[0]
      if (!bid || deck.closed.includes('bid:' + id)) return state
      amount = quote(bid.price, item.collection).proceeds
      if (Math.round(amount * 1e8) <= 0) return state
      next.closed = [...deck.closed, 'bid:' + id]
    }
    next.owns = deck.owns.filter(i => i !== id)
    delete next.listings[id]
  } else if (kind === 'list' || kind === 'offer') {
    if (!item || (kind === 'list') !== owns || !unitsFor(action.price) || deck.packs.includes(id)) return state
    if (kind === 'list' && Math.round(quote(action.price, item.collection).proceeds * 1e8) <= 0) return state
    next[kind === 'list' ? 'listings' : 'offers'][id] = action.price
  } else if (kind === 'cancel') {
    if (!deck.listings[id] && !deck.offers[id]) return state
    detail = deck.listings[id] ? 'Listing cancelled' : 'Offer cancelled'
    delete next.listings[id]
    delete next.offers[id]
  } else if (kind === 'send') {
    const to = destination(action.recipient, state.decks)
    if (!to || to.id === deck.id) return state
    recipient = to.id
    detail = 'Sent to ' + to.name
    if (item && state.decks.some(d => d.id === recipient && (d.owns.includes(id) || d.packs.includes(id)))) return state
    if (item) {
      if (!owns) return state
      next.owns = deck.owns.filter(i => i !== id)
      delete next.listings[id]
    } else {
      const coin = deck.coins.find(c => c.id === id)
      if (!coin || !action.amount || !unitsFor(action.amount, coin.decimals)) return state
      asset = id
      amount = -action.amount
      title = coin.ticker + ' to ' + to.name
    }
  } else if (kind === 'accept' || kind === 'decline') {
    const proposal = trades(deck).find(t => t.id === id)
    const trade =
      proposal && (proposal.state === 'incoming' || kind === 'decline')
        ? { ...proposal, ...termsOf(proposal, deck.rounds[id]) }
        : undefined
    if (!trade || deck.closed.includes(id)) return state
    next.closed = [...deck.closed, id]
    title = 'Trade with ' + trade.counterparty
    if (kind === 'accept') {
      if (
        trade.theirs.some(i => deck.owns.includes(i) || deck.packs.includes(i)) ||
        !trade.yours.every(i => deck.owns.includes(i))
      )
        return state
      amount = trade.sweetener
      next.owns = [...new Set([...deck.owns.filter(i => !trade.yours.includes(i)), ...trade.theirs])]
      trade.yours.forEach(i => delete next.listings[i])
    }
  } else if (kind === 'follow') {
    next.following = deck.following.includes(id) ? deck.following.filter(h => h !== id) : [...deck.following, id]
    return { ...state, decks: state.decks.map(d => (d === deck ? next : d)) }
  } else {
    const result = play(next, action as Play)
    if (!result) return state
    if (!result.title) return replace()
    title = result.title
    amount = result.amount ?? 0
    received = result.received
    direction = result.direction
    detail = result.detail ?? detail
  }
  const retained = new Set(next.owns)
  if (next.avatar && !retained.has(next.avatar)) next.avatar = undefined
  next.folders = Object.fromEntries(
    Object.entries(next.folders).map(([name, ids]) => [name, ids.filter(i => retained.has(i))])
  )
  next.highlights = next.highlights.filter(i => retained.has(i))
  next.wants = next.wants.filter(i => !retained.has(i))
  next.limits = next.limits.filter(l => l.kind !== 'item' || !retained.has(l.target))
  for (const key of Object.keys(next.offers)) if (retained.has(key)) delete next.offers[key]
  for (const key of Object.keys(next.listings)) if (!retained.has(key)) delete next.listings[key]
  const coin = deck.coins.find(c => c.id === asset)!
  const units = 10 ** coin.decimals
  const change = Math.round(amount * units)
  const balance = Math.round(coin.balance * units) + change
  if (!Number.isSafeInteger(balance) || balance < 0 || (amount && !change)) return state
  next.coins = next.coins.map(c => (c === coin ? { ...c, balance: balance / units } : c))
  next.events = [
    {
      id: 'demo-' + deck.events.length,
      text: title,
      detail,
      direction: kind === 'send' ? -1 : direction,
      credit,
      at: new Date().toISOString(),
      cardId: received ?? item?.id,
      assetId: asset,
      quotedBsv: action.kind === 'list' || action.kind === 'offer' ? action.price : undefined,
      amount: change / units,
      note: action.kind === 'send' ? action.note : undefined,
      sats: asset === 'bsv' ? change : undefined
    },
    ...next.events
  ]
  return {
    ...state,
    decks: state.decks.map(d => {
      if (d === deck) return next
      if (d.id !== recipient) return d
      const wrap = item && action.kind === 'send' && action.wrap
      return {
        ...d,
        packs: wrap ? [id, ...d.packs] : d.packs,
        redeemed: item && deck.redeemed[id] ? { ...d.redeemed, [id]: deck.redeemed[id] } : d.redeemed,
        giftNotes: wrap ? { ...d.giftNotes, [id]: action.note ?? '' } : d.giftNotes,
        events: [
          {
            id: 'demo-' + d.events.length,
            text: wrap ? 'Wrapped gift' : (item?.name ?? 'Payment from ' + deck.name),
            at: new Date().toISOString(),
            assetId: asset,
            amount: -change / units,
            cardId: wrap ? undefined : item?.id,
            packId: wrap ? id : undefined,
            note: action.kind === 'send' ? action.note : undefined,
            direction: 1,
            detail: 'Received from ' + deck.name,
            sats: asset === 'bsv' ? -change : undefined
          },
          ...d.events
        ],
        ...(item
          ? {
              wants: d.wants.filter(i => i !== id),
              limits: d.limits.filter(l => l.kind !== 'item' || l.target !== id),
              offers: Object.fromEntries(Object.entries(d.offers).filter(([key]) => key !== id))
            }
          : {}),
        owns: item && !wrap ? [...new Set([...d.owns, id])] : d.owns,
        coins: !change
          ? d.coins
          : d.coins.some(c => c.id === asset)
            ? d.coins.map(c =>
                c.id === asset ? { ...c, balance: (Math.round(c.balance * units) - change) / units } : c
              )
            : [...d.coins, { ...coin, balance: -change / units }]
      }
    })
  }
}

import type { Collectible as Holding } from '@bsv/expo-wallet-toolbox/core/collectibles/collectiblesModel'
import type { AppChain } from '@bsv/expo-wallet-toolbox/core/networks'

export type Card = {
  id: string
  name: string
  group: string
  set: string
  traits: [string, string][]
  colors: string[]
  image?: string
  thumb?: string
  rank?: number
  rarity?: string
  shape?: number
  edition?: number
  collection?: string
  supply?: number
  release?: string
  extension?: { origin: string; picture?: string }
  market?: { origin: string; media: string; height?: number; sats: number; sale: boolean; picture?: string }
  live?: { holding: Holding; chain: AppChain }
}

export function walletCard(holding: Holding, chain: AppChain): Card {
  const info = metadata(holding.map)
  return {
    ...info,
    edition: holding.number ?? info.edition,
    id: holding.outpoint,
    name: holding.name,
    group: holding.collectionId,
    set: holding.collectionName,
    traits: holding.traits,
    colors: ['#145443', '#17191e'],
    live: { holding, chain }
  }
}

export function groupCards(cards: Card[]) {
  const groups = new Map<string, Card[]>()
  for (const card of cards) {
    const group = groups.get(card.group)
    if (group) group.push(card)
    else groups.set(card.group, [card])
  }
  return [...groups.values()]
}

export function coverFor(cards: Card[], avatar?: string) {
  function score(card: Card) {
    const ratio = card.shape ?? 1
    return (ratio >= 1.2 ? 3 : ratio >= 0.95 ? 2 : 0) + 1 / Math.sqrt(card.rank ?? 1)
  }
  return cards.filter(c => c.id !== avatar).sort((a, b) => score(b) - score(a))[0] ?? cards[0]
}

export function matches(card: Card, value: string) {
  const query = value.toLowerCase().trim()
  return !query || [card.name, card.set, ...card.traits.flat()].some(s => s.toLowerCase().includes(query))
}

export type Deck = {
  id: string
  name: string
  handle?: string
  tint?: string
  albumCover?: string
  pinned?: boolean
  locked?: boolean
  network?: string
  include?: boolean
  sats?: number
  balanceAt?: number
  photo?: string
  pattern?: string
  avatar?: string
  cards: Card[]
  at?: number
  summary?: { value: string; cardsUsd?: number; change: number; progress: number }
}
export type Activity = {
  id: string
  text: string
  quotedBsv?: number
  credit?: { assetId: string; amount: number }
  direction?: number
  sats?: number
  detail?: string
  at?: string
  amount?: number
  assetId?: string
  cardId?: string
  packId?: string
  note?: string
  category?: string
  txid?: string
}
export type Currency = { id: string; name: string; ticker: string; balance: number; price?: number; color: string }

export function positive(value: unknown) {
  const n = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value
  return typeof n === 'number' && Number.isSafeInteger(n) && n > 0 ? n : undefined
}
export function metadata(map?: Record<string, unknown>) {
  let sub = map?.subTypeData ?? map?.subtypedata
  if (typeof sub === 'string')
    try {
      sub = JSON.parse(sub)
    } catch {
      sub = undefined
    }
  const data = (sub && typeof sub === 'object' ? sub : {}) as Record<string, unknown>
  const id = data.collectionId ?? map?.collectionId
  const rarity = data.rarityLabel ?? map?.rarity
  const release = data.releaseDate ?? map?.releaseDate
  return {
    collection: typeof id === 'string' && /^[a-f0-9]{64}_\d{1,10}$/i.test(id) ? id.toLowerCase() : undefined,
    edition: positive(data.mintNumber ?? data.edition ?? map?.edition),
    supply: positive(data.quantity ?? data.supply ?? map?.supply),
    rarity: typeof rarity === 'string' ? rarity.slice(0, 60) : undefined,
    release: typeof release === 'string' ? release.slice(0, 40) : undefined
  }
}

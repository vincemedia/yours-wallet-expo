import { metadata, type Card } from './model'
import { Utils } from '@bsv/sdk'
export const marketApi = 'https://ordinals.gorillapool.io/api/market'
const outpoint = /^[0-9a-f]{64}_\d{1,10}$/i
const images = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
export function parseMarket(rows: unknown, sales = false): Card[] {
  if (!Array.isArray(rows)) throw Error('Missing 1Sat results')
  const results = new Map<string, Card>()
  for (const row of rows) {
    const list = row?.data?.list,
      origin = row?.origin,
      meta = origin?.data?.map
    if (
      !list ||
      typeof row.outpoint !== 'string' ||
      typeof origin?.outpoint !== 'string' ||
      !outpoint.test(row.outpoint) ||
      !outpoint.test(origin?.outpoint) ||
      !Number.isSafeInteger(list.price) ||
      list.price < 1
    )
      continue
    if (sales ? list.sale !== true : !!row.spend || !!list.sale) continue
    const name = typeof meta?.name === 'string' ? meta.name.trim().slice(0, 100) : ''
    const info = metadata(meta)
    const type = origin.data?.insc?.file?.type
    const media = typeof type === 'string' ? type.split('/')[0] : 'other'
    const height = sales ? row.spend_height : row.height
    results.set(row.outpoint, {
      ...info,
      id: row.outpoint,
      group: origin.outpoint,
      set: info.collection ? 'Collection ' + info.collection.slice(0, 10) : sales ? '1Sat sale' : '1Sat listing',
      name: name || 'Ordinal ' + origin.outpoint.slice(0, 12),
      colors: ['#11583c', '#202125'],
      traits: [
        ['Origin', origin.outpoint],
        ['Outpoint', row.outpoint],
        ['Status', height ? 'Confirmed' : 'Unconfirmed']
      ],
      market: {
        origin: origin.outpoint,
        media,
        height: Number.isSafeInteger(height) && height > 0 ? height : undefined,
        sats: list.price,
        sale: sales,
        picture: images.has(origin.data?.insc?.file?.type)
          ? 'https://ordinals.gorillapool.io/content/' + origin.outpoint
          : undefined
      }
    })
  }
  return [...results.values()]
}

export type Query = {
  sales?: boolean
  text?: string
  collection?: string
  sort?: string
  ceiling?: number
  offset?: number
  limit?: number
}
export function marketUrl({ sales, text, collection, sort, ceiling, offset = 0, limit = 30 }: Query) {
  let url = marketApi + (sales ? '/sales' : '') + '?limit=' + limit + '&offset=' + offset
  if (collection) {
    if (!outpoint.test(collection)) throw Error('Invalid collection')
    url +=
      '&q=' +
      encodeURIComponent(
        Utils.toBase64(Utils.toArray(JSON.stringify({ map: { subTypeData: { collectionId: collection } } }), 'utf8'))
      )
  }
  if (text?.trim()) url += '&text=' + encodeURIComponent(text.trim().slice(0, 100))
  if (sort === 'Lowest' || sort === 'Highest') url += '&sort=price&dir=' + (sort === 'Lowest' ? 'asc' : 'desc')
  if (ceiling) url += '&maxPrice=' + ceiling
  return url
}
export async function readIndex(url: string, signal?: AbortSignal) {
  const abort = new AbortController()
  const cancel = () => abort.abort()
  if (signal?.aborted) throw Error('Cancelled')
  signal?.addEventListener('abort', cancel)
  const timer = setTimeout(cancel, 12000)
  try {
    const response = await fetch(url, { signal: abort.signal })
    if (!response.ok) throw Error('Index unavailable')
    return await response.json()
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
  }
}
export async function marketPage(query: Query, signal?: AbortSignal) {
  const rows = await readIndex(marketUrl(query), signal)
  const cards = parseMarket(rows, query.sales).filter(
    c => (!query.collection || c.collection === query.collection) && (!query.ceiling || c.market!.sats <= query.ceiling)
  )
  if (query.sort === 'Lowest' || query.sort === 'Highest')
    cards.sort((a, b) => (a.market!.sats - b.market!.sats) * (query.sort === 'Lowest' ? 1 : -1))
  return { cards, count: rows.length as number }
}
export function editionKey(c: Card) {
  return c.collection && c.edition !== undefined ? c.collection + ':' + c.edition : c.market?.origin
}
export function completion(held: Card[], listings: Card[], collection: string, supply?: number) {
  const owned = new Set<number>(),
    duplicates = new Set<number>(),
    deals = new Map<number, Card>()
  const valid = (c: Card) =>
    c.collection === collection && c.edition !== undefined && c.edition >= 1 && (!supply || c.edition <= supply)
  for (const c of held)
    if (valid(c)) {
      if (owned.has(c.edition!)) duplicates.add(c.edition!)
      owned.add(c.edition!)
    }
  for (const c of listings)
    if (valid(c) && c.market && !c.market.sale && !owned.has(c.edition!)) {
      const prior = deals.get(c.edition!)
      if (!prior || prior.market!.sats > c.market.sats) deals.set(c.edition!, c)
    }
  const cards = [...deals.values()]
  const cost = cards.reduce((sum, c) => sum + c.market!.sats, 0)
  return {
    owned,
    duplicates,
    cards,
    cost: Number.isSafeInteger(cost) ? cost : undefined,
    missing: supply === undefined ? undefined : supply - owned.size
  }
}

import { PublicKey, type WalletInterface } from '@bsv/sdk'
import type { Card } from './model'
import { readIndex } from './market'

export type ExtensionChain = 'main' | 'test'
export const indexHost = (chain: ExtensionChain) =>
  chain === 'main' ? 'https://api.1sat.app' : 'https://testnet.api.1sat.app'

// Same deposit window as @1sat/actions syncAddresses. Do not run that action
// on mobile. It also internalizes outputs and sweeps plain deposits.
export async function depositAddresses(
  wallet: Pick<WalletInterface, 'getPublicKey'>,
  originator: string,
  chain: ExtensionChain,
  signal: AbortSignal
) {
  const addresses = new Set<string>()
  for (const protocol of ['onesat', 'p 1sat']) {
    for (let i = 0; i < 5; i++) {
      if (signal.aborted) throw Error('Cancelled')
      const { publicKey } = await wallet.getPublicKey(
        { protocolID: [0, protocol], keyID: '1sat ' + i, forSelf: true },
        originator
      )
      addresses.add(PublicKey.fromString(publicKey).toAddress(chain))
    }
  }
  return [...addresses]
}

function canonical(id: unknown) {
  const match = typeof id === 'string' && /^([a-f0-9]{64})[._:](\d{1,10})$/i.exec(id)
  if (match && Number(match[2]) <= 0xffffffff) return match[1].toLowerCase() + '.' + Number(match[2])
}

const clean = (s?: string) =>
  s
    ?.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '')
    .trim()
    .slice(0, 120)
export function importedCard(row: unknown, chain: ExtensionChain, owner?: string): Card | undefined {
  if (!row || typeof row !== 'object') throw Error('Invalid output')
  const output = row as Record<string, unknown>
  const id = canonical(output.outpoint)
  const raw = owner ? output.events : output.tags
  if (!id || !Number.isSafeInteger(output.satoshis) || Number(output.satoshis) < 0) throw Error('Invalid output')
  // Trust basket membership for older, higher-value inscriptions. A public
  // address search also includes ordinary cash outputs, so be stricter there.
  if (output.spend || output.spendable === false || !output.satoshis || (owner && output.satoshis !== 1)) return
  const tags = Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : []
  if (owner && !tags.includes('own:' + owner)) throw Error('Unconfirmed owner')
  if (tags.some(v => /^(lock:|bsv2[01]:|type:(application\/(bsv-20|op-ns)|token|panda\/tag|yours\/tag)(;|$))/i.test(v)))
    return
  const tag = (key: string) => tags.find(t => t.startsWith(key + ':'))?.slice(key.length + 1)
  const originTag = tag('origin')
  const origin = originTag !== undefined ? canonical(originTag) : tags.includes('origin') || !owner ? id : undefined
  if (!origin) {
    if (originTag !== undefined) throw Error('Invalid inscription')
    return
  }
  const type = tags
    .find(t => t.startsWith('type:') && t.includes('/'))
    ?.slice(5)
    .split(';')[0]
  const picture =
    type && /^image\/(png|jpeg|webp|gif|avif)$/i.test(type) ? indexHost(chain) + '/content/' + origin : undefined
  const set = clean(tag('collection')) || 'Yours extension'
  return {
    id,
    group: 'extension:' + set,
    set,
    name: clean(tag('name')) || 'Ordinal ' + origin.slice(0, 10),
    traits: [
      ['Origin', origin],
      ['Outpoint', id]
    ],
    colors: ['#145443', '#17191e'],
    extension: { origin, picture }
  }
}

export function mergeInventory(local: Card[], imported: Card[], excluded: string[] = []) {
  const seen = new Set([...local.map(c => c.id), ...excluded].map(id => canonical(id) ?? id))
  const result = [...local]
  for (const card of imported) {
    const id = canonical(card.id)
    if (!id || seen.has(id)) continue
    seen.add(id)
    result.push(card)
  }
  return result
}

export type Inventory = { cards: Card[]; partial: boolean }
// Keep valid neighbors when a service returns a malformed output. Report the
// gap so a bad record cannot make the rest of the wallet look empty.
function appendPage(cards: Card[], rows: unknown[], chain: ExtensionChain, owner?: string) {
  let partial = false
  for (const row of rows) {
    try {
      const card = importedCard(row, chain, owner)
      if (card) cards.push(card)
    } catch {
      partial = true
    }
  }
  return partial
}

export async function addressInventory(
  address: string,
  chain: ExtensionChain,
  signal: AbortSignal,
  read = readIndex
): Promise<Inventory> {
  const cards: Card[] = []
  let partial = false
  const base =
    indexHost(chain) +
    '/1sat/txo/search?key=' +
    encodeURIComponent('own:' + address) +
    '&unspent=true&events=true&sats=true&limit=100'
  let from: number | undefined
  // The ascending score cursor is inclusive. Repeated boundary rows are
  // deduplicated by outpoint. Never skip other outputs with the same score.
  try {
    for (let page = 0; page < 20 && !signal.aborted; page++) {
      const rows = await read(base + (from === undefined ? '' : '&from=' + from), signal)
      // The service encodes an empty search as JSON null.
      if (rows === null) return { cards: mergeInventory([], cards), partial }
      if (!Array.isArray(rows) || rows.length > 100) break
      if (appendPage(cards, rows, chain, address)) partial = true
      if (rows.length < 100) return { cards: mergeInventory([], cards), partial }
      const last = rows[rows.length - 1].score
      if (!Number.isFinite(last) || (from !== undefined && last <= from)) break
      from = last
    }
  } catch {
    /* Keep complete pages and show an incomplete scan. */
  }
  return { cards: mergeInventory([], cards), partial: true }
}

export async function storageInventory(
  chain: ExtensionChain,
  signal: AbortSignal,
  page: (offset: number) => Promise<{ outputs: unknown[]; totalOutputs: number }>
): Promise<Inventory> {
  const cards: Card[] = []
  let partial = false
  try {
    let offset = 0
    while (offset < 10000 && !signal.aborted) {
      const { outputs, totalOutputs } = await page(offset)
      if (!Array.isArray(outputs) || outputs.length > 100 || !Number.isSafeInteger(totalOutputs) || totalOutputs < 0)
        break
      if (appendPage(cards, outputs, chain)) partial = true
      offset += outputs.length
      if (offset >= totalOutputs) return { cards, partial }
      if (!outputs.length) break
    }
  } catch {
    /* Address discovery remains available if storage is offline. */
  }
  return { cards, partial: true }
}

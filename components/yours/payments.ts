import type { Asset } from '@/showcase/lib/types'
import { SPREAD, spreadOn } from '@/showcase/lib/data/swap'
import { traders } from '@/showcase/lib/data/market'
import { paymailFor } from '@/showcase/lib/data/personas'
import { addressOf } from '@/showcase/lib/chat'
import { checkHandle } from '@/showcase/lib/data/handles'
import { handleFor, identityKeyFor } from '@/showcase/lib/data/accounts'

export function unitsFor(amount: number, decimals = 8) {
  const scale = 10 ** decimals
  const units = Math.round(amount * scale)
  return Number.isSafeInteger(units) && units > 0 && units / scale === amount ? units : undefined
}

export function parseAmount(raw: string, decimals: number) {
  const clean = raw.trim().replace(',', '.')
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(clean)) return
  if ((clean.split('.')[1] ?? '').slice(decimals).match(/[1-9]/)) return
  const value = Number(clean)
  if (unitsFor(value, decimals)) return value
}

// Sample prices have at most eight decimal places. Compute with integer units
// so both the review and the ledger truncate only once, at the receiving asset.
export function swapQuote(from: Asset, to: Asset, amount: number) {
  const debit = unitsFor(amount, from.decimals)
  const a = unitsFor(from.price),
    b = unitsFor(to.price)
  if (!debit || !a || !b || from.id === to.id || amount > from.balance) return
  const scale = 10 ** to.decimals
  const numerator = BigInt(debit) * BigInt(a) * BigInt(scale) * BigInt(Math.round((1 - SPREAD) * 10000))
  const denominator = BigInt(10 ** from.decimals) * BigInt(b) * BigInt(10000)
  const credit = Number(numerator / denominator)
  const total = Math.round(to.balance * scale) + credit
  if (credit <= 0 || !Number.isSafeInteger(total)) return
  return { received: credit / scale, balance: total / scale, fee: spreadOn(amount * from.price).fee }
}

type Local = { id: string; name: string; handle?: string }
type Destination = Local & { contact?: string; external?: boolean; keys?: string[] }

const contacts = traders.map(({ name, handle }) => ({
  id: addressOf(handle),
  name,
  contact: handle,
  handle: paymailFor(handle, name) ?? addressOf(handle),
  keys: [identityKeyFor(handle), identityKeyFor('chat:' + handle)]
}))

// Generated handles and rented handles share a namespace with sample paymail.
const reservedContacts = new Set(contacts.flatMap(d => [d.contact, d.handle.split('@')[0]]).filter(Boolean))
export function availableHandle(name: string, decks: Local[], active?: string) {
  const check = checkHandle(name, { current: decks.find(d => d.id === active)?.handle?.split('@')[0] })
  if (!check.ok) return check
  if (reservedContacts.has(check.name) || decks.some(d => d.handle === check.name + '@yours.org'))
    return { ok: false as const, error: 'Already taken' }
  return check
}

export function newHandle(name: string, decks: Local[]) {
  const used = [...reservedContacts, ...decks.map(d => d.handle?.split('@')[0] ?? '')]
  const generated = handleFor(name, used)
  return (availableHandle(generated, decks).ok ? generated : handleFor('deck', used)) + '@yours.org'
}

function aliases(d: Destination) {
  const keys = d.keys ?? [identityKeyFor(d.id)]
  return [
    d.id,
    d.handle,
    d.contact,
    d.contact ? addressOf(d.contact, { qualified: true }) : d.handle && '@' + d.handle,
    d.contact ? '@' + d.contact : undefined,
    d.handle && !d.handle.startsWith('@') && '@' + d.handle.split('@')[0],
    ...keys.flatMap(k => [k, k.replace(/^demo:/, '')])
  ]
    .filter((v): v is string => !!v)
    .map(v => v.toLowerCase())
}

// Searching is deliberately separate from resolution. Partial identifiers can
// suggest a row but never select it on the user's behalf.
export function recipients(raw: string, decks: Local[], active: string) {
  const needle = raw.trim().toLowerCase()
  return [...decks, ...contacts].filter(
    d =>
      d.id !== active && (!needle || d.name.toLowerCase().includes(needle) || aliases(d).some(a => a.includes(needle)))
  ) as Destination[]
}
export function destination(raw: string, decks: Local[]): Destination | undefined {
  const input = raw.trim().toLowerCase()
  if (!input) return
  const exact = decks.find(d => d.id.toLowerCase() === input) ?? decks.find(d => d.handle?.toLowerCase() === input)
  if (exact) return exact
  const directory = [...decks, ...contacts]
  const matches = directory.filter(d => aliases(d).includes(input))
  if (matches.length === 1) return matches[0]
  if (!matches.length && (/^0[23][a-f0-9]{64}$/.test(input) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input)))
    return { id: input, name: raw.trim(), external: true }
  if (matches.length || input.includes('@')) return
  const byName = directory.filter(d => d.name.toLowerCase() === input)
  if (byName.length === 1) return byName[0]
}
export function destinationLabel(raw: string, target: Destination) {
  if (target.external) return 'External recipient · Demo only'
  const address = /^(demo:)?0[23][a-f0-9]{64}$/i.test(raw.trim()) ? raw.trim() : (target.handle ?? target.id)
  return (target.contact ? 'Sample contact' : 'Your deck') + ' · ' + address
}

// A dollar budget buys whole asset units only, rounded down.
export function fromDollars(raw: string, asset: Asset) {
  const dollars = parseAmount(raw, 2)
  const price = unitsFor(asset.price)
  if (!dollars || !price) return
  const scale = 10 ** asset.decimals
  const units = Number((BigInt(Math.round(dollars * 100)) * BigInt(1000000) * BigInt(scale)) / BigInt(price))
  if (units > 0 && Number.isSafeInteger(units)) return units / scale
}

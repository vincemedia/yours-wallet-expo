import { cardById, catalogue, demoSession, updateDemo } from '@/components/yours/demo'
import { groupCards, matches } from '@/components/yours/model'
import { isListed } from '@/showcase/lib/data/market'
import { getCollectible } from '@/showcase/lib/data/collections'

const active = (s: ReturnType<typeof demoSession>) => s.decks.find(d => d.id === s.active)!
it('keeps the original three decks, real artwork references and per-set album pages', () => {
  const s = demoSession()
  expect(s.decks.map(d => d.name)).toEqual(['Trading', 'Flexfolio', 'Watch List'])
  expect(active(s).packs).toHaveLength(3)
  expect(groupCards(catalogue)).toHaveLength(2)
  expect(new Set(catalogue.map(c => c.group))).toEqual(new Set(['counterfeit-rares', 'pixel-foxes']))
  for (const deck of s.decks) {
    expect(deck.owns).toContain(deck.avatar)
    expect(deck.packs.every(id => !deck.owns.includes(id) && cardById(id))).toBe(true)
  }
  for (const deck of s.decks) expect(deck.owns.every(id => !!getCollectible(id))).toBe(true)
  expect(catalogue.some(c => matches(c, 'pixel foxes'))).toBe(true)
})
it('unwraps once and discards all sample changes with the session', () => {
  const s = demoSession()
  const action = { kind: 'open' as const, id: active(s).packs[0] }
  const opened = updateDemo(s, action)
  expect(active(opened).packs).toHaveLength(2)
  expect(active(opened).owns).toContain(action.id)
  expect(updateDemo(opened, action)).toBe(opened)
  expect(demoSession()).toEqual(s)
})
it('settles a demo purchase once, and rejects overdrafts and non-finite sends', () => {
  const s = demoSession()
  const id = catalogue.find(c => !active(s).owns.includes(c.id) && isListed(getCollectible(c.id)!))!.id
  const bought = updateDemo(s, { kind: 'buy', id })
  expect(active(bought).owns).toContain(id)
  expect(active(bought).coins[0].balance).toBeLessThan(active(s).coins[0].balance)
  expect(updateDemo(bought, { kind: 'buy', id })).toBe(bought)
  for (const amount of [10000, 0, -1, NaN, Infinity, 1e-10]) {
    expect(updateDemo(s, { kind: 'send', id: 'bsv', recipient: 'trading', amount })).toBe(s)
  }
})
it('conserves a transfer across decks and prices swaps after the spread', () => {
  const s = demoSession()
  const next = updateDemo(s, { kind: 'send', recipient: 'trading', id: 'bsv', amount: 0.1 })
  expect(next.decks[0].coins[0].balance).toBeCloseTo(s.decks[0].coins[0].balance + 0.1)
  expect(active(next).coins[0].balance).toBeCloseTo(active(s).coins[0].balance - 0.1)
  const swapped = updateDemo(s, { kind: 'swap', id: 'bsv', target: 'free', amount: 1 })
  expect(active(swapped).coins[1].balance).toBeCloseTo(active(s).coins[1].balance + 18.57)
  expect(active(swapped).coins[0].balance).toBeCloseTo(active(s).coins[0].balance - 1)
})
it('makes a clean empty deck and isolates preferences and sample sign-ins across switches', () => {
  const original = demoSession()
  const id = active(original).owns[0]
  const filed = updateDemo(original, { kind: 'folders', id: original.active, folders: { Keep: [id] } })
  const next = updateDemo(filed, { kind: 'create', id: 'New deck' })
  expect(active(next).coins.every(c => c.balance === 0)).toEqual(true)
  expect(active(next).signedIn).toHaveLength(0)
  expect(active(next).folders).toEqual({})
  expect(active(updateDemo(next, { kind: 'switch', id: original.active })).folders).toEqual({ Keep: [id] })
  expect(demoSession()).toEqual(original)
})

it('reuses bundled artwork metadata while resolving generated cards outside the catalogue', () => {
  expect(cardById(catalogue[0].id)).toBe(catalogue[0])
  expect(cardById('pixel-foxes:4218')?.id).toBe('pixel-foxes:4218')
  expect(cardById('not-a-card')).toBeUndefined()
})

it('allows blind swap to show its empty state before a new deck receives any cards', () => {
  const fresh = active(updateDemo(demoSession(), { kind: 'create', id: 'Empty' }))
  expect(cardById(fresh.owns[0])).toBeUndefined()
})

import { demoSession, packsLeft, updateDemo, type Session } from '@/components/yours/demo'
import { extras } from '@/components/yours/play'

const active = (s: Session) => s.decks.find(d => d.id === s.active)!
const mint = { kind: 'mint' as const, id: 'mint-flexfolio-0' }
it('mints after Fast Refresh retains decks from before price limits and highlights', () => {
  const s = demoSession()
  for (const deck of s.decks) for (const key of Object.keys(extras())) Reflect.deleteProperty(deck, key)
  const before = active(s).coins.find(c => c.id === 'bsv')!.balance
  const next = updateDemo(s, mint)
  expect(active(next).coins.find(c => c.id === 'bsv')!.balance).toBeCloseTo(before - 0.128, 8)
  expect(active(next).limits).toEqual([])
  expect(next.decks.every(d => Array.isArray(d.highlights))).toBe(true)
})
it('preserves existing choices and leaves rejected actions unchanged when only limits are missing', () => {
  const s = demoSession()
  const d = active(s)
  d.highlights = [d.owns[0]]
  Reflect.deleteProperty(d, 'limits')
  expect(updateDemo(s, { kind: 'mint', id: 'invalid' })).toBe(s)
  const next = updateDemo(s, mint)
  expect(active(next).highlights).toEqual(d.highlights)
  expect(active(next).limits).toEqual([])
  expect(d.limits).toBeUndefined()
})
it('charges the displayed total once and keeps each sealed pack until its own tear', () => {
  const s = demoSession()
  const request = { ...mint, quantity: 2 }
  const paid = updateDemo(s, request)
  const d = active(paid)
  expect(packsLeft(paid)).toBe(packsLeft(s) - 2)
  expect(d.events).toHaveLength(1)
  expect(d.events[0].sats).toBe(-25600000)
  expect(d.boosters).toHaveLength(2)
  expect(d.owns).toEqual(active(s).owns)
  expect(d.boosters[0].cards).not.toEqual(d.boosters[1].cards)
  for (const pack of d.boosters) expect(new Set(pack.cards).size).toBe(10)
  expect(updateDemo(paid, request)).toBe(paid)
  const tear = { kind: 'openBooster' as const, id: d.boosters[0].id }
  const other = updateDemo(paid, { kind: 'switch', id: 'trading' })
  expect(updateDemo(other, tear)).toBe(other)
  const opened = updateDemo(paid, tear)
  expect(active(opened).owns).toEqual(expect.arrayContaining(d.boosters[0].cards))
  expect(active(opened).coins).toEqual(d.coins)
  expect(active(opened).boosters.map(b => b.opened)).toEqual([true, false])
  expect(updateDemo(opened, tear)).toBe(opened)
  expect(active(demoSession()).boosters).toHaveLength(0)
})
it('rejects invalid quantities, oversold drops and unfunded mints without changing inventory', () => {
  const s = demoSession()
  for (const quantity of [0, -1, 1.5, 11, Infinity, NaN]) expect(updateDemo(s, { ...mint, quantity })).toBe(s)
  const empty = updateDemo(s, { kind: 'create', id: 'Empty' })
  expect(updateDemo(empty, mint)).toBe(empty)
  const ten = updateDemo(s, { ...mint, quantity: 10 })
  expect(active(ten).boosters).toHaveLength(10)
  active(s).boosters = Array.from({ length: packsLeft(s) }, (_, i) => ({ id: String(i), cards: [], opened: true }))
  expect(updateDemo(s, mint)).toBe(s)
})

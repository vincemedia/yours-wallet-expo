import { whoisOf } from '@/showcase/lib/chat'
import { traders } from '@/showcase/lib/data/market'
import { identityKeyFor } from '@/showcase/lib/data/accounts'
import { availableHandle, destination, recipients, parseAmount, fromDollars } from '@/components/yours/payments'
import { demoSession, updateDemo, type Session } from '@/components/yours/demo'
const active = (s: Session) => s.decks.find(d => d.id === s.active)!
const balance = (s: Session, id: string) => active(s).coins.find(c => c.id === id)!.balance
it('settles both sides of swaps at exactly the asset precision and records both amounts', () => {
  const s = demoSession()
  const paid = updateDemo(s, { kind: 'swap', id: 'bsv', target: 'free', amount: 1 })
  expect(balance(paid, 'free')).toBe(2158.57)
  expect(active(paid).events[0]).toMatchObject({
    amount: -1,
    assetId: 'bsv',
    credit: { amount: 18.57, assetId: 'free' }
  })
  expect(updateDemo(s, { kind: 'swap', id: 'fire', target: 'bsv', amount: 1.75 })).toBe(s)
})
it('refuses over-precision instead of silently rounding a send or order', () => {
  const s = demoSession()
  for (const [id, amount] of [
    ['bsv', 0.000000009],
    ['free', 0.006],
    ['nana', 0.75]
  ] as const)
    expect(updateDemo(s, { kind: 'send', id, amount, recipient: 'trading' })).toBe(s)
  expect(updateDemo(s, { kind: 'list', id: active(s).owns[0], price: 1e-10 })).toBe(s)
})
it('resolves typed deck names and handles, blocks self payments and refuses typos', () => {
  const s = demoSession()
  for (const recipient of ['@Trading', ' TRADING@yours.org ', 'Trading']) {
    const sent = updateDemo(s, { kind: 'send', id: 'bsv', amount: 1, recipient })
    expect(balance({ ...sent, active: 'trading' }, 'bsv')).toBe(1.4218)
  }
  for (const recipient of ['@flexfolio', 'Flexfolio', 'tradnig'])
    expect(updateDemo(s, { kind: 'send', id: 'bsv', amount: 1, recipient })).toBe(s)
})
it('clears stale wants, ceilings and bids on delivery and classifies both sides of a card transfer', () => {
  const s = demoSession()
  const d = s.decks.find(d => d.id === 'trading')!
  const id = active(s).owns.find(i => !d.owns.includes(i) && !d.packs.includes(i))!
  d.wants.push(id)
  d.offers[id] = 0.1
  const limited = updateDemo({ ...s, active: d.id }, { kind: 'limit', scope: 'item', id, bid: false, ceiling: 0.12 })
  const sent = updateDemo({ ...limited, active: s.active }, { kind: 'send', id, recipient: d.id })
  const received = active({ ...sent, active: d.id })
  expect(received.owns).toContain(id)
  expect(received.wants).not.toContain(id)
  expect(received.limits).toHaveLength(0)
  expect(received.offers[id]).toBeUndefined()
  expect(received.events[0].direction).toBe(1)
  expect(active(sent).events[0].direction).toBe(-1)
  expect(d.offers[id]).toBe(0.1)
})

it('adds a new token to a deck on first delivery and credits subsequent sends once', () => {
  const s = demoSession()
  const send = { kind: 'send', id: 'fire', amount: 25, recipient: 'trading' } as const
  const sent = updateDemo(updateDemo(s, send), send)
  expect(balance(sent, 'fire')).toBe(4770)
  expect(active({ ...sent, active: 'trading' }).coins.filter(c => c.id === 'fire')).toMatchObject([{ balance: 50 }])
})
it('accepts a decimal comma, checks raw precision and rounds dollar budgets down', () => {
  expect(parseAmount('1,23', 2)).toBe(1.23)
  expect(parseAmount('1.000000000000000001', 8)).toBeUndefined()
  expect(parseAmount('1,00.1', 2)).toBeUndefined()
  expect(parseAmount('1e2', 8)).toBeUndefined()
  expect(fromDollars('0.009', active(demoSession()).coins[0])).toBeUndefined()
  expect(fromDollars('1.23', active(demoSession()).coins[1])).toBe(1.23)
})

it('searches contacts and decks without authorizing partial sends or paying oneself by key', () => {
  const { decks, active } = demoSession()
  expect(
    recipients('', decks, active)
      .slice(0, 2)
      .map(d => d.id)
  ).toEqual(['trading', 'watchlist'])
  expect(recipients('jey', decks, active)[0].name).toBe('Jeynik')
  expect(destination('jey', decks)).toBeUndefined()
  const key = identityKeyFor('1072')
  expect(recipients(key.slice(-12), decks, active)[0].name).toBe('Jeynik')
  for (const input of [key, key.slice(5), '@1072', identityKeyFor('chat:1072')])
    expect(destination(input, decks)?.name).toBe('Jeynik')
  expect(destination(identityKeyFor(active), decks)?.id).toBe(active)
  expect(destination('elsewhere@example.org', decks)?.external).toBe(true)
  expect(destination('02' + 'b'.repeat(64), decks)?.external).toBe(true)
})

it('resolves the qualified identity shown in chat and never lets a display name capture an address', () => {
  const s = demoSession()
  const impostor = updateDemo(s, { kind: 'create', id: 'outside@example.org' })
  expect(destination('outside@example.org', impostor.decks)?.external).toBe(true)
  for (const trader of traders) {
    const who = whoisOf(trader.handle, trader.name)
    for (const key of [who.address, who.qualified, who.identityKey])
      expect(destination(key, impostor.decks)?.contact).toBe(trader.handle)
  }
})

it('shares handle availability across decks and keeps new decks independent of the last selected assets', () => {
  const s = demoSession()
  const created = updateDemo(s, { kind: 'create', id: 'FreshDemo' })
  const fresh = active(created)
  expect(fresh.coins.map(c => c.id)).toEqual(['bsv', 'free'])
  expect(fresh.handle).toBe('freshdemo@yours.org')
  expect(availableHandle('FreshDemo', created.decks, s.active).ok).toBe(false)
  const other = { ...created, active: s.active }
  expect(updateDemo(other, { kind: 'handle', id: 'freshdemo', term: 'monthly' })).toBe(other)
  const reserved = updateDemo(s, { kind: 'create', id: 'support' })
  expect(active(reserved).handle).not.toBe('support@yours.org')
})

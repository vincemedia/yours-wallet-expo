import { demoSession, updateDemo, type Session } from '@/components/yours/demo'
import { draw, threads, trades } from '@/components/yours/play'
import { SWAP_FEE_BSV } from '@/showcase/lib/data/blind'
import { itemOffers } from '@/showcase/lib/data/market'
import { getCollectible, allCollectibles, getCollection } from '@/showcase/lib/data/collections'
afterEach(() => {
  jest.restoreAllMocks()
})

const current = (s: Session) => s.decks.find(d => d.id === s.active)!
it('draws an unowned card, charges once and removes the outgoing card from folders and listings', () => {
  const s = demoSession(),
    d = current(s),
    id = d.owns[0]
  d.listings[id] = 1
  d.folders.Keep = [id]
  const received = draw(d, id)!
  const next = updateDemo(s, { kind: 'blind', id })
  expect(current(next).owns).toContain(received.id)
  expect(current(next).owns).not.toContain(id)
  expect(current(next).coins[0].balance).toBeCloseTo(d.coins[0].balance - SWAP_FEE_BSV, 7)
  expect(current(next).listings[id]).toBeUndefined()
  expect(current(next).folders.Keep).toEqual([])
  expect(updateDemo(next, { kind: 'blind', id })).toBe(next)
  expect(d.folders.Keep).toEqual([id])
})
it('delivers a gift sealed to the other deck, then unwraps it once', () => {
  const s = demoSession(),
    id = current(s).owns.find(i => !s.decks[0].owns.includes(i) && !s.decks[0].packs.includes(i))!
  const sent = updateDemo(s, { kind: 'send', id, recipient: 'trading', note: 'For you', wrap: true })
  expect(sent.decks[0].packs[0]).toBe(id)
  expect(sent.decks[0].giftNotes[id]).toBe('For you')
  expect(sent.decks[0].owns).not.toContain(id)
  expect(current(sent).owns).not.toContain(id)
  const delivered = updateDemo({ ...sent, active: 'trading' }, { kind: 'open', id })
  expect(current(delivered).owns).toContain(id)
  expect(updateDemo(delivered, { kind: 'open', id })).toBe(delivered)
})
it('settles valid bids as a batch and rejects stale or duplicate selections', () => {
  const s = demoSession(),
    d = current(s),
    ids = d.owns.filter(id => itemOffers(id).length).slice(0, 2)
  expect(ids).toHaveLength(2)
  const next = updateDemo(s, { kind: 'sellBids', id: '', ids })
  expect(current(next).coins[0].balance).toBeGreaterThan(d.coins[0].balance)
  expect(updateDemo(next, { kind: 'sellBids', id: '', ids })).toBe(next)
  expect(updateDemo(s, { kind: 'sellBids', id: '', ids: [ids[0], ids[0]] })).toBe(s)
})
it('rejects unfunded chat payments atomically and never persists conversations after reset', () => {
  const s = demoSession(),
    d = current(s),
    t = threads(d)[0]
  const send = (bsv: number) =>
    updateDemo(s, {
      kind: 'message',
      id: t.handle,
      name: t.name,
      message: { id: 'qa', at: '', from: 'me', deal: { kind: 'paid', bsv } }
    })
  expect(send(Infinity)).toBe(s)
  expect(send(9999999)).toBe(s)
  expect(threads(current(send(1)))[0].messages.at(-1)?.id).toBe('qa')
  expect(threads(current(demoSession()))[0].messages.at(-1)?.id).not.toBe('qa')
})
it('only redeems valid owned passes and disallows reuse', () => {
  const s = { ...demoSession(), active: 'trading' }
  const id = current(s).owns[0]
  // Exercise redemption with a test-only entitlement on an owned sample.
  jest.replaceProperty(getCollectible(id)!, 'status', 'valid')
  const used = updateDemo(s, { kind: 'redeem', id })
  expect(current(used).redeemed[id]).toBeTruthy()
  expect(updateDemo(used, { kind: 'redeem', id })).toBe(used)
})

it('resolves every sample card to a set, including the cards used by the album and tour', () => {
  const groups = new Set(allCollectibles.map(item => item.collection))
  expect([...groups].sort()).toEqual(['counterfeit-rares', 'pixel-foxes'])
  for (const slug of groups) expect(getCollection(slug)?.slug).toBe(slug)
})
it('renames and deletes the trade marker with its folder and isolates other decks', () => {
  const s = demoSession(),
    id = s.active,
    card = current(s).owns[0]
  const created = updateDemo(s, { kind: 'folders', id, folders: { Keep: [card] } })
  const shared = updateDemo(created, { kind: 'tradeFolder', id: 'Keep' })
  const renamed = updateDemo(shared, {
    kind: 'folders',
    id,
    folders: { Sell: [card] },
    rename: { from: 'Keep', to: 'Sell' }
  })
  expect(current(renamed).forTrade).toEqual(['Sell'])
  expect(current(updateDemo(renamed, { kind: 'folders', id, folders: {} })).forTrade).toEqual([])
  expect(current(shared).forTrade).toEqual(['Keep'])
  expect(current(updateDemo(shared, { kind: 'switch', id: 'trading' })).forTrade).toEqual([])
})
it('applies a counter once and prevents reusing a closed trade', () => {
  const s = demoSession(),
    d = current(s),
    trade = trades(d).find(
      t => t.state === 'incoming' && t.yours.every(i => d.owns.includes(i)) && !t.theirs.some(i => d.owns.includes(i))
    )!
  const a = { kind: 'counter' as const, id: trade.id, sweetener: 0, note: 'Even swap' }
  for (const sweetener of [1e-9, -1e-9, -12]) expect(updateDemo(s, { ...a, sweetener })).toBe(s)
  const offered = updateDemo(s, a)
  expect(current(offered).rounds[trade.id][0].note).toBe('Even swap')
  const closed = updateDemo(offered, { kind: 'decline', id: trade.id })
  expect(updateDemo(closed, a)).toBe(closed)
  expect(updateDemo(closed, { kind: 'accept', id: trade.id })).toBe(closed)
})
it('books a paid placement only with owned inventory and available funds', () => {
  const s = demoSession(),
    d = current(s)
  const a = {
    kind: 'sponsor' as const,
    id: getCollectible(d.owns[0])!.collection,
    slot: 'story' as const,
    days: 1,
    headline: 'Explore'
  }
  const paid = current(updateDemo(s, a))
  expect(paid.sponsors).toHaveLength(1)
  expect(paid.coins[0].balance).toBeLessThan(d.coins[0].balance)
  const empty = updateDemo(s, { kind: 'create', id: 'Empty' })
  expect(updateDemo(empty, a)).toBe(empty)
  expect(updateDemo(s, { ...a, days: -1 })).toBe(s)
})
it('starts each demo with fresh balances and privacy choices', () => {
  const s = demoSession(),
    d = current(s),
    id = d.owns[0]
  const hidden = updateDemo(s, { kind: 'hide', id: getCollectible(id)!.collection })
  const featured = updateDemo(hidden, { kind: 'highlight', id })
  const adjusted = updateDemo(featured, { kind: 'adjust', id: '10' })
  expect(current(adjusted).coins[0].balance).toBeCloseTo(d.coins[0].balance + 10)
  expect(current(adjusted).highlights).toEqual([id])
  expect(demoSession()).toEqual(s)
})

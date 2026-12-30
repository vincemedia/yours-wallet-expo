import { demoActivity, demoSession, updateDemo, type Session } from '@/components/yours/demo'
import { getCollectible, getCollection, allCollectibles } from '@/showcase/lib/data/collections'
import { itemOffers, isListed, listingPrice } from '@/showcase/lib/data/market'
import { inboxFor, priceMatches } from '@/components/yours/inbox'
import { setInventory } from '@/components/yours/setInventory'
import { exportRecords } from '@/components/yours/records'
import { trades } from '@/components/yours/play'

afterEach(() => {
  jest.restoreAllMocks()
})

const current = (s: Session) => s.decks.find(d => d.id === s.active)!

it('hides a watched set without losing its holdings or affecting another deck', () => {
  const s = demoSession()
  const d = current(s)
  const id = getCollectible(d.owns[0])!.collection
  const watched = d.watching.includes(id) ? s : updateDemo(s, { kind: 'watch', id })
  const hidden = updateDemo(watched, { kind: 'hide', id })
  expect(current(hidden).hidden).toContain(id)
  expect(current(hidden).watching).not.toContain(id)
  expect(current(hidden).owns).toEqual(d.owns)
  expect(hidden.decks[0]).toBe(watched.decks[0])
  const restored = updateDemo(hidden, { kind: 'watch', id })
  expect(current(restored).hidden).not.toContain(id)
  expect(current(restored).watching).toContain(id)
  expect(updateDemo(s, { kind: 'hide', id: 'unknown' })).toBe(s)
})

it('rejects a trade if a wrapped gift already holds the incoming card', () => {
  const s = demoSession()
  const deck = current(s)
  const t = trades(deck).find(t => t.state === 'incoming' && t.theirs.length)!
  deck.packs = [t.theirs[0], ...deck.packs]
  expect(updateDemo(s, { kind: 'accept', id: t.id })).toBe(s)
  expect(updateDemo(s, { kind: 'counter', id: t.id, sweetener: 0, note: '' })).toBe(s)
})

it('keeps a redeemed pass used when it changes decks and comes back', () => {
  const s = { ...demoSession(), active: 'trading' }
  const id = current(s).owns[0]
  // Exercise redemption with a test-only entitlement on an owned sample.
  jest.replaceProperty(getCollectible(id)!, 'status', 'valid')
  expect(id).toBeTruthy()
  const used = updateDemo(s, { kind: 'redeem', id })
  const sent = updateDemo(used, { kind: 'send', id, recipient: 'flexfolio' })
  expect(sent.decks[1].owns).toContain(id)
  expect(sent.decks[1].redeemed[id]).toEqual(current(used).redeemed[id])
  const received = { ...sent, active: 'flexfolio' }
  expect(updateDemo(received, { kind: 'redeem', id })).toBe(received)
})
it('preserves unread notices until selected and marks only existing entries as read', () => {
  const s = demoSession()
  const original = inboxFor(current(s)).filter(n => !n.read)
  const one = updateDemo(s, { kind: 'read', id: original[0].id })
  expect(inboxFor(current(one)).filter(n => !n.read)).toEqual(original.slice(1))
  const all = updateDemo(one, { kind: 'read', id: 'all' })
  expect(inboxFor(current(all)).every(n => n.read)).toBe(true)
  const sent = updateDemo(
    { ...all, active: 'trading' },
    { kind: 'send', id: 'bsv', recipient: 'flexfolio', amount: 0.01 }
  )
  expect(inboxFor(sent.decks[1]).filter(n => !n.read)).toEqual([expect.objectContaining({ record: 'demo-0' })])
})

it('counts the full supply, retains later acquisitions and never duplicates them in a larger window', () => {
  const set = getCollection('pixel-foxes')!
  const ids = [...current(demoSession()).owns, 'pixel-foxes:65']
  const first = setInventory(set, ids, 60)
  expect(first.size).toBe(1000000)
  expect(first.held).toHaveLength(8)
  expect(first.items).toHaveLength(61)
  expect(first.items.at(-1)?.id).toBe('pixel-foxes:65')
  expect(setInventory(set, ids, 120).items).toHaveLength(120)
})

it('keeps individual gift names and artwork out of activity until each is opened', () => {
  const s = demoSession()
  const d = current(s)
  const parcels = demoActivity(d).filter(e => e.packId)
  expect(parcels).toHaveLength(3)
  for (const e of parcels) {
    expect(e.cardId).toBeUndefined()
    expect(exportRecords([e])).not.toContain(getCollectible(e.packId!)!.name)
  }
  const id = parcels[1].packId!
  const after = demoActivity(current(updateDemo(s, { kind: 'open', id })))
  expect(after.find(e => e.id === parcels[1].id)?.cardId).toBe(id)
  expect(after.filter(e => e.packId)).toHaveLength(2)
})

it('opens a new gift through the receiving record and keeps the original receipt', () => {
  const s = demoSession()
  const id = current(s).owns.find(i => !s.decks[0].owns.includes(i) && !s.decks[0].packs.includes(i))!
  const sent = updateDemo(s, { kind: 'send', recipient: 'trading', id, wrap: true, note: 'Happy birthday' })
  const receipt = sent.decks[0].events[0]
  expect(receipt.packId).toBe(id)
  expect(receipt.cardId).toBeUndefined()
  const opened = updateDemo({ ...sent, active: 'trading' }, { kind: 'open', id })
  expect(current(opened).events.find(e => e.id === receipt.id)).toMatchObject({
    note: 'Happy birthday',
    cardId: id,
    packId: undefined
  })
})

it('notifies once for overlapping ceilings and keeps hidden and wrapped cards private', () => {
  const s = demoSession()
  const d = current(s)
  const item = allCollectibles.find(i => !d.owns.includes(i.id) && !d.packs.includes(i.id) && isListed(i))!
  const ceiling = listingPrice(item)
  const set = updateDemo(s, { kind: 'limit', scope: 'set', id: item.collection, ceiling, bid: false })
  const both = updateDemo(set, { kind: 'limit', scope: 'item', id: item.id, ceiling, bid: true })
  const deck = current(both)
  const hits = (account: typeof deck) => priceMatches(account).filter(h => h.item.id === item.id)
  expect(hits(deck)).toHaveLength(1)
  expect(hits({ ...deck, packs: [item.id] })).toHaveLength(0)
  expect(hits({ ...deck, hidden: [item.collection] })).toHaveLength(0)
  const notice = (session: Session) => inboxFor(current(session)).find(n => 'prices' in n)
  expect(notice(s)).toBeUndefined()
  expect(notice(both)?.read).toBe(false)
  const read = updateDemo(both, { kind: 'read', id: notice(both)!.id })
  expect(notice(read)?.read).toBe(true)
  const removed = deck.limits.reduce((state, l) => updateDemo(state, { kind: 'removeLimit', id: l.id }), read)
  expect(notice(removed)).toBeUndefined()
  expect(updateDemo(removed, { kind: 'read', id: notice(both)!.id })).toBe(removed)
})

it('closes filled bids and never logs duplicate cancellations as payments', () => {
  const s = demoSession()
  const d = current(s)
  const id = d.owns.find(id => itemOffers(id).length)!
  const listed = updateDemo(s, { kind: 'list', id, price: 0.23 })
  expect(current(listed).events[0]).toMatchObject({ quotedBsv: 0.23, sats: 0 })
  const cancelled = updateDemo(listed, { kind: 'cancel', id })
  expect(updateDemo(cancelled, { kind: 'cancel', id })).toBe(cancelled)
  const sold = updateDemo(listed, { kind: 'sell', id })
  expect(current(sold).closed).toContain('bid:' + id)
  expect(current(sold).listings[id]).toBeUndefined()
  expect(current(sold).events[0].sats).toBeGreaterThan(0)
})

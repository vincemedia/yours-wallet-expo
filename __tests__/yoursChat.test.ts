import { demoSession, updateDemo, type Session } from '@/components/yours/demo'
import { threads, unreadChat } from '@/components/yours/play'
import { conversationPreview, dealDescription, nextReply } from '@/components/yours/chatDeals'
import { getCollectible } from '@/showcase/lib/data/collections'
import { askingPrice } from '@/showcase/lib/data/market'
import { quote } from '@/showcase/lib/data/fees'
import type { Deal } from '@/showcase/lib/chat'

const active = (s: Session) => s.decks.find(d => d.id === s.active)!
const post = (s: Session, deal: Deal, id = 'msg') =>
  updateDemo(s, {
    kind: 'message',
    id: '1072',
    name: 'Jeynik',
    message: { id, at: new Date(1000).toISOString(), from: 'me', deal }
  })
const answer = (s: Session) => updateDemo(s, { kind: 'reply', ...nextReply(s)! })

it('settles a request once in the originating deck even after a switch', () => {
  const s = demoSession()
  const before = Date.now()
  const sent = post(s, { kind: 'ask', bsv: 0.01 })
  const pending = nextReply(sent)!
  expect(pending.due).toBeGreaterThanOrEqual(before + 2400)
  expect(pending.due).toBeLessThanOrEqual(Date.now() + 3600)
  const switched = updateDemo(sent, { kind: 'switch', id: 'trading' })
  const paid = answer(switched)
  expect(paid.active).toBe('trading')
  expect(active(paid)).toBe(active(switched))
  const sender = active({ ...paid, active: s.active })
  expect(sender.coins[0].balance).toBe(11.744)
  expect(sender.decisions.msg).toBe('accepted')
  expect(sender.events[0].sats).toBe(1000000)
  expect(threads(sender)[0].messages.at(-1)?.from).toBe('1072')
  expect(nextReply(paid)).toBeUndefined()
  expect(updateDemo(paid, { kind: 'reply', ...pending })).toBe(paid)
  const reset = demoSession()
  expect(updateDemo(reset, { kind: 'reply', ...pending })).toBe(reset)
})

it('ignores a delayed reply to a withdrawn offer', () => {
  const s = post(demoSession(), { kind: 'ask', bsv: 0.01 })
  const pending = nextReply(s)!
  const withdrawn = updateDemo(s, { kind: 'decision', thread: '1072', id: 'msg', choice: 'withdrawn' })
  expect(updateDemo(withdrawn, { kind: 'reply', ...pending })).toBe(withdrawn)
  expect(nextReply(withdrawn)).toBeUndefined()
  expect(active(withdrawn).events).toEqual([])
})

it('shows exact satoshis and records chat gifts in card activity', () => {
  const s = demoSession()
  const amount = { kind: 'paid', bsv: 0.00000001 } as const
  expect(dealDescription(amount, true)).toContain('0.00000001 BSV')
  expect(active(post(s, amount)).events[0]).toMatchObject({ sats: -1, direction: -1 })
  const id = active(s).owns[0]
  const gift = post(s, { kind: 'gift', collectibleId: id })
  expect(active(gift).events[0]).toMatchObject({ cardId: id, direction: -1 })
  expect(active(gift).owns).not.toContain(id)
  expect(nextReply(gift)).toBeUndefined()
})

it('uses net proceeds for chat sales and drops stale or overpriced offers', () => {
  const s = demoSession()
  const item = active(s)
    .owns.map(id => getCollectible(id)!)
    .find(i => askingPrice(i) > 0.01)!
  const deal = { kind: 'sale', collectibleId: item.id, bsv: 0.01 } as const
  const sale = post(s, deal)
  const paid = active(answer(sale))
  const sats = Math.round(quote(deal.bsv, item.collection).proceeds * 1e8)
  expect(paid.events[0]).toMatchObject({ sats, cardId: item.id })
  expect(paid.owns).not.toContain(item.id)
  expect(dealDescription(deal, true)).toContain((sats / 1e8).toString())
  const stale = updateDemo(sale, { kind: 'burn', id: item.id })
  expect(active(answer(stale)).decisions.msg).toBe('declined')
  expect(active(answer(stale)).coins).toEqual(active(s).coins)
  const overpriced = post(s, { ...deal, bsv: 100000 })
  expect(active(answer(overpriced)).decisions.msg).toBe('declined')
  expect(post(s, { ...deal, bsv: 1e-8 })).toBe(s)
})

it('blocks overspending and double purchases and settles an incoming exchange in the correct direction', () => {
  const s = demoSession()
  const d = active(s)
  const mine = d.owns[0],
    theirs = d.wants.find(id => !d.packs.includes(id) && !d.owns.includes(id))!
  expect(theirs).toBeTruthy()
  expect(post(s, { kind: 'bid', bsv: 12, collectibleId: theirs })).toBe(s)
  expect(post(s, { kind: 'bid', bsv: 1, collectibleId: d.packs[0] })).toBe(s)
  const t = threads(d)[0]
  d.messages = [
    { ...t, messages: [{ id: 'swap', at: '', from: t.handle, deal: { kind: 'swap', mine: [theirs], theirs: [mine] } }] }
  ]
  const accept = { kind: 'decision', id: 'swap', thread: t.handle, choice: 'accepted' } as const
  const swapped = updateDemo(s, accept)
  expect(active(swapped).owns).toContain(theirs)
  expect(active(swapped).owns).not.toContain(mine)
  expect(updateDemo(swapped, accept)).toBe(swapped)
})

it('opens only the visible conversation and makes a later reply unread again', () => {
  const s = demoSession()
  const t = threads(active(s)).find(t => unreadChat(active(s), t))!
  const seen = { kind: 'seen' as const, id: t.handle, messageId: t.messages.at(-1)!.id }
  const opened = updateDemo(s, seen)
  expect(unreadChat(active(opened), t)).toBe(false)
  const sent = updateDemo(opened, {
    kind: 'message',
    id: t.handle,
    name: t.name,
    message: { from: 'me', id: 'again', at: '', deal: { kind: 'ask', bsv: 0.01 } }
  })
  expect(unreadChat(active(sent), threads(active(sent))[0])).toBe(false)
  const replied = answer(sent)
  expect(updateDemo(replied, seen)).toBe(replied)
  expect(unreadChat(active(replied), threads(active(replied))[0])).toBe(true)
})

it('shows a one-satoshi payment in the conversation list without rounding', () => {
  const sent = post(demoSession(), { kind: 'paid', bsv: 1e-8 })
  expect(conversationPreview(threads(active(sent))[0].messages.at(-1))).toBe('Sent 0.00000001 BSV')
})

it('rejects an unrepresentable credit and lets the next request settle', () => {
  const s = demoSession()
  expect(post(s, { kind: 'ask', bsv: 90071992 })).toBe(s)
  const pending = post(s, { kind: 'ask', bsv: 0.01 })
  active(pending).coins[0].balance = 90071992.54
  const declined = answer(pending)
  expect(active(declined).decisions.msg).toBe('declined')
  expect(nextReply(declined)).toBeUndefined()
  const adjusted = updateDemo(declined, { kind: 'adjust', id: '-10' })
  const second = post(adjusted, { kind: 'ask', bsv: 0.01 }, 'next')
  expect(active(answer(second)).decisions.next).toBe('accepted')
})

it('applies the fee to the seller on an incoming bid and the gross price to a buyer', () => {
  for (const kind of ['bid', 'sale'] as const) {
    const s = demoSession()
    const d = active(s)
    const id = kind === 'bid' ? d.owns[0] : d.wants.find(id => !d.packs.includes(id) && !d.owns.includes(id))!
    const t = threads(d)[0]
    const bsv = 0.1
    d.messages = [
      {
        ...t,
        messages: [
          { id: 'offer', at: new Date().toISOString(), from: t.handle, deal: { kind, bsv, collectibleId: id } }
        ]
      }
    ]
    const accepted = active(updateDemo(s, { kind: 'decision', thread: t.handle, id: 'offer', choice: 'accepted' }))
    const delta = kind === 'bid' ? quote(bsv, getCollectible(id)!.collection).proceeds : -bsv
    expect(accepted.events[0].sats).toBe(Math.round(delta * 1e8))
    expect(accepted.owns.includes(id)).toBe(kind === 'sale')
  }
})

import { rng } from '@/showcase/lib/rng'
import { caught } from '@/showcase/lib/standing'
import { notificationsFor } from '@/showcase/lib/data/notifications'
import type { Sample } from './play'

export function priceMatches(deck: Sample) {
  // A sealed card is already spoken for. Its listing must not give away
  // its identity while the gift is still unopened.
  const excluded = new Set([...deck.owns, ...deck.packs])
  const seen = new Set<string>()
  return caught(deck.limits, excluded).filter(({ item }) => {
    if (deck.hidden.includes(item.collection) || seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}

export function inboxFor(deck: Sample) {
  const matches = priceMatches(deck)
  // Read state belongs to this snapshot, including the particular ceilings
  // that triggered it. Keep the key bounded even for a large collection.
  const alerts = []
  if (matches.length) {
    const signature = matches.map(h => [h.item.id, h.price, h.standing.at, h.standing.id])
    const id = 'prices:' + rng(JSON.stringify(signature)).int(0, 0xffffffff).toString(36)
    alerts.push({
      id,
      title: matches.length === 1 ? '1 price match' : matches.length + ' price matches',
      body: 'Listed at or below your ceiling · View wants',
      prices: true,
      read: deck.read.includes(id)
    })
  }
  const transfers = deck.events
    .filter(e => e.direction === 1)
    .map(e => ({
      id: 'received:' + e.id,
      title: e.text,
      body: e.detail,
      record: e.id,
      read: deck.read.includes('received:' + e.id)
    }))
  const seeded = notificationsFor(deck.id)
    .filter(
      n =>
        n.kind !== 'floor' ||
        (n.collection && deck.watching.includes(n.collection) && !deck.hidden.includes(n.collection))
    )
    .map(n => ({ ...n, read: n.read || deck.read.includes(n.id) || deck.read.includes('all') }))
  return [...transfers, ...alerts, ...seeded]
}

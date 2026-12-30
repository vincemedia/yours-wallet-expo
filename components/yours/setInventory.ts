import { collectionSize, getCollectible } from '@/showcase/lib/data/collections'
import { FOX_SLUG, foxPage } from '@/showcase/lib/data/foxes'
import type { Collection, Collectible } from '@/showcase/lib/types'

// A large set ships a small sample. Always include cards acquired on a later
// page, even when the owner reopens the set at the beginning.
export function setInventory(set: Collection, owns: string[], shown: number) {
  const size = collectionSize(set)
  const held = owns.map(getCollectible).filter((i): i is Collectible => i?.collection === set.slug)
  if (set.slug !== FOX_SLUG) return { size, held, items: set.items, more: false }
  const page = foxPage(0, Math.min(shown, size))
  const ids = new Set(page.map(i => i.id))
  return { size, held, items: [...page, ...held.filter(i => !ids.has(i.id))], more: page.length < size }
}

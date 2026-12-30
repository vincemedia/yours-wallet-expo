import { createContext, useContext, useState } from 'react'

// Detail pages replace the parent view in Shell. Keep only the parent’s
// browsing position while it is on the stack, never a payment or chat draft.
export class PagePosition {
  offset = 0
  scrollTo(y: number) {
    this.offset = y
  }
  fields = new Map<string, string | number>()
}
export const Position = createContext<PagePosition | undefined>(undefined)
export function usePageState<T extends string | number>(key: string, initial: T) {
  type Value = T extends number ? number : string
  const page = useContext(Position)
  const [value, set] = useState<Value>(() => (page?.fields.get(key) ?? initial) as Value)
  const change = (next: Value) => {
    page?.fields.set(key, next)
    set(next)
  }
  return [value, change] as const
}

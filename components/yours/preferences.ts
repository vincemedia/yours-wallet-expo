import AsyncStorage from '@react-native-async-storage/async-storage'
import { useMemo, useSyncExternalStore } from 'react'
import { Alert } from 'react-native'

export type Want = { key: string; name: string; limit?: number }
export type SavedRequest = { address: string; sats?: number; at: number }
export type Preferences = {
  extensionSync?: boolean
  opened: string[]
  favorites: string[]
  pins: string[]
  covers: Record<string, string>
  showcase: string[]
  wants: Want[]
  muted: string[]
  read: string[]
  notes: Record<string, { note: string; category: string }>
  requests: SavedRequest[]
  watching: string[]
  unit: string
  art?: string
  photo?: string
  tint?: string
  pattern?: string
  include?: boolean
  albumCover?: string
}
export type Options = { prefs: Preferences; save: (patch: Partial<Preferences>) => void }
const defaults: Preferences = {
  opened: [],
  favorites: [],
  pins: [],
  covers: {},
  showcase: [],
  wants: [],
  muted: [],
  read: [],
  notes: {},
  requests: [],
  watching: [],
  unit: 'Auto'
}
export function toggle(values: string[], id: string) {
  return values.includes(id) ? values.filter(v => v !== id) : [...values, id]
}
export function preferenceKey(network: string, identity?: string) {
  return identity ? 'yours:local:v1:' + network + ':' + identity : undefined
}

// A receive sheet and the deck behind it may both be mounted. Share the latest
// snapshot and serialize writes, including across rapid deck switches.
const stores = new Map<string, ReturnType<typeof createStore>>()
function createStore(key: string) {
  let snapshot: Options | undefined
  const listeners = new Set<() => void>()
  let writing = Promise.resolve()
  function update(prefs: Preferences) {
    snapshot = { prefs, save }
    listeners.forEach(f => f())
  }
  function save(patch: Partial<Preferences>) {
    if (!snapshot || !listeners.size) return
    const next = { ...snapshot.prefs, ...patch }
    update(next)
    writing = writing
      .then(() => AsyncStorage.setItem(key, JSON.stringify(next)))
      .catch(() => {
        Alert.alert('Changes could not be saved on this device')
      })
  }
  const store = {
    get: () => snapshot,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      if (!stores.has(key)) {
        stores.set(key, store)
        void AsyncStorage.getItem(key)
          .then(raw => {
            const saved = raw ? JSON.parse(raw) : {}
            for (const [field, value] of Object.entries(defaults)) {
              if (
                field in saved &&
                (typeof saved[field] !== typeof value ||
                  Array.isArray(saved[field]) !== Array.isArray(value) ||
                  saved[field] === null)
              )
                throw Error()
            }
            update({ ...defaults, ...saved })
          })
          .catch(() =>
            Alert.alert('Can’t load deck preferences', 'Reopen the wallet to retry. Local changes are disabled.')
          )
      }
      return () => {
        listeners.delete(listener)
        void writing.then(() => {
          if (!listeners.size && stores.get(key) === store) stores.delete(key)
        })
      }
    }
  }
  return store
}
const none = { get: () => undefined, subscribe: () => () => {} }
export function usePreferences(key?: string) {
  const store = useMemo(() => {
    if (!key) return none
    // Resolve at subscription time. Concurrent mounts may have both rendered
    // before the first subscriber created its shared store.
    return {
      get: () => stores.get(key)?.get(),
      subscribe: (listener: () => void) => (stores.get(key) ?? createStore(key)).subscribe(listener)
    }
  }, [key])
  return useSyncExternalStore(store.subscribe, store.get)
}

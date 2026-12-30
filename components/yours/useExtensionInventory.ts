import { useEffect, useMemo, useState } from 'react'
import { useLocalStorage } from '@bsv/expo-wallet-toolbox/core/context/LocalStorageProvider'
import { useWalletPreferences, visibleCollectibles } from '@bsv/expo-wallet-toolbox/core/permissions/walletPreferences'
import { extensionSource } from './extensionSource'
import { confirmSecretAuth } from '@bsv/expo-wallet-toolbox/ui/components/ui/secretAuthGate'
import { addressInventory, depositAddresses, mergeInventory, type Inventory } from './extensionInventory'
import { readExtensionStorage } from './extensionStorage'
import type { Card } from './model'
import type { Options } from './preferences'

type State = { key: string; mobile?: boolean; enabled: boolean; loading: boolean; cards: Card[]; message?: string }
const empty: Card[] = []

export function useExtensionInventory(
  key: string,
  profile: number,
  identity: string | undefined,
  chain: string,
  options?: { prefs: Pick<Options['prefs'], 'extensionSync'>; save: Options['save'] }
) {
  const { getMnemonicMaterial } = useLocalStorage()
  const [state, set] = useState<State>()
  const [version, tick] = useState(0)
  const prefs = useWalletPreferences()
  const preference = typeof options?.prefs.extensionSync === 'boolean' ? options.prefs.extensionSync : undefined
  const ready = !!options && process.env.EXPO_PUBLIC_E2E !== '1'
  useEffect(() => {
    if (!ready || !identity || (chain !== 'test' && chain !== 'main')) return
    const controller = new AbortController()
    const { signal } = controller
    async function run() {
      const raw = await getMnemonicMaterial()
      if (signal.aborted || !raw || !identity || (chain !== 'test' && chain !== 'main')) return
      const source = extensionSource(raw, profile, identity, chain, preference)
      if (!source) return
      const { enabled, mobile } = source
      if (!enabled) {
        set({ key, mobile, enabled, loading: false, cards: empty })
        return
      }
      const { wallet, identityKey, addresses: legacy } = source
      const network = chain
      set(old => ({ key, mobile, enabled, loading: true, cards: old?.key === key ? old.cards : empty }))
      const inventory = new Map<string, Inventory>()
      const publish = (name: string, part: Inventory) => {
        if (signal.aborted) return
        inventory.set(name, part)
        const stored = inventory.get('storage')?.cards ?? empty
        const indexed = [...inventory].filter(([k]) => k !== 'storage').flatMap(([, v]) => v.cards)
        // Prefer richer metadata when one source has only an outpoint.
        const cards = mergeInventory(
          [],
          [...stored.filter(c => c.extension?.picture), ...indexed, ...stored.filter(c => !c.extension?.picture)]
        )
        set(old => ({
          key,
          mobile,
          enabled,
          loading: true,
          cards: cards.length ? cards : old?.key === key ? old.cards : empty
        }))
      }
      let derived = true
      const scan = async () => {
        const addresses = new Set(legacy)
        try {
          for (const address of await depositAddresses(wallet, 'yours', network, signal)) addresses.add(address)
        } catch {
          derived = false
        }
        const queue = [...addresses]
        async function worker() {
          while (!signal.aborted && queue.length) {
            const address = queue.shift()!
            publish(address, await addressInventory(address, network, signal))
          }
        }
        await Promise.all([worker(), worker(), worker()])
      }
      await Promise.all([
        readExtensionStorage(wallet, identityKey, network, signal)
          .then(result => publish('storage', result))
          .catch(() => publish('storage', { cards: [], partial: true })),
        scan()
      ])
      if (signal.aborted) return
      const storageFailed = inventory.get('storage')?.partial
      const indexFailed = !derived || [...inventory].some(([name, v]) => name !== 'storage' && v.partial)
      const message =
        storageFailed || indexFailed
          ? (storageFailed && indexFailed
              ? 'Some 1Sat results are unavailable.'
              : storageFailed
                ? 'Extension storage is unavailable.'
                : 'Some addresses could not be fully checked.') + ' Results may be incomplete.'
          : undefined
      set(old =>
        old?.key === key
          ? {
              ...old,
              loading: false,
              message,
              cards: [...inventory.values()].some(v => v.cards.length) ? old.cards : empty
            }
          : old
      )
    }
    void run().catch(() => {
      if (!signal.aborted)
        set({
          key,
          enabled: true,
          loading: false,
          cards: empty,
          message: 'Could not check the extension wallet. Unlock it and retry.'
        })
    })
    return () => controller.abort()
  }, [ready, key, profile, identity, chain, preference, getMnemonicMaterial, version])
  const cards = useMemo(
    () =>
      visibleCollectibles(
        (state?.cards ?? empty).map(card => ({ card, outpoint: card.id, collectionId: card.group })),
        prefs
      ).map(r => r.card),
    [state?.cards, prefs]
  )
  if (!ready || state?.key !== key) return
  return {
    ...state,
    cards,
    retry: () => tick(n => n + 1),
    toggle: async () => {
      if (!state.enabled && !(await confirmSecretAuth('Find extension collectibles'))) return
      options?.save({ extensionSync: !state.enabled })
    }
  }
}

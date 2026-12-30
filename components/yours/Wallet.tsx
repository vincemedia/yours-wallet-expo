import { useProfileToDo } from '@/components/wallet/useProfileToDo'
import { useMessagesSelector } from '@/components/wallet/messages/messagesStore'
import { usePaymentRequests, useNow } from '@bsv/expo-wallet-toolbox/ui/hooks/usePaymentRequests'
import { useExtensionInventory } from './useExtensionInventory'
import { mergeInventory } from './extensionInventory'
import { useNetInfo } from '@react-native-community/netinfo'
import { usePreferences, preferenceKey, type Options } from './preferences'
import { readHistory, snapshot, type Snapshot } from './liveHistory'
import { PROFILE_COLORS } from '@bsv/expo-wallet-toolbox/core/profiles/profileColors'
import { nextReply } from './chatDeals'
import { valueOfIds } from '@/showcase/lib/portfolio'
import { getCollection, collectionSize } from '@/showcase/lib/data/collections'
import { marketStats } from '@/showcase/lib/data/market'
import { groupCards } from './model'
import { usd } from './UI'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useFocusEffect } from 'expo-router'
import { useWallet } from '@bsv/expo-wallet-toolbox/core/context/WalletContext'
import { useProfiles } from '@bsv/expo-wallet-toolbox/core/profiles/profileStore'
import { visibleProfiles } from '@bsv/expo-wallet-toolbox/core/profiles/profileLayout'
import { storageMatchesNetwork } from '@bsv/expo-wallet-toolbox/core/net/chainMatch'
import { readWalletBalance } from '@bsv/expo-wallet-toolbox/core/storage/methods/walletBalanceSql'
import { getExchangeRate } from '@bsv/expo-wallet-toolbox/core/services/exchangeRate'
import { useHideBalance } from '@bsv/expo-wallet-toolbox/core/hideBalance'
import { useCollectibles } from '@/components/wallet/collectibles/useCollectibles'
import { useQuickActions } from '@/hooks/useQuickActions'
import {
  cardById,
  demoActivity,
  demoSession,
  packsLeft,
  updateDemo,
  withDemoDefaults,
  type DemoAction,
  type Session
} from './demo'
import { type Activity, type Deck, type Currency, walletCard, type Card } from './model'
import { Shell } from './Shell'

export type WalletView = {
  initialTab?: number
  active: Deck
  decks: Deck[]
  coins: Currency[]
  events: Activity[]
  change: (id: string) => void
  hidden: boolean
  hide: (value: boolean) => void
  demo?: {
    day: boolean
    theme: (day: boolean) => void
    remaining: number
    account: Session['decks'][number]
    returning: boolean
    exit: () => void
    apply: (action: DemoAction) => boolean
  }
  live?: {
    collection: ReturnType<typeof useCollectibles>
    extension?: ReturnType<typeof useExtensionInventory>
    offline: boolean
    options?: Options
    gifts: Card[]
    network: string
    preview: () => void
    folderKey?: string
    refresh: () => Promise<void>
    loading: boolean
    error?: string
    profiles: boolean
    backupDue: boolean
    unreadMessages: number
    paymentRequests: number
    addShared: () => Promise<void>
    balanceAt?: number
    balanceError: boolean
    priceAt?: number
    historyError: boolean
    historyLoading: boolean
    historyTotal?: number
    loadAll: () => void
    closeHistory: () => void
    retry: () => void
  }
}
// Payments, chat and settings replace the deck object but leave these
// inventory arrays intact. Revalue only when ownership or visibility changes.
type Holdings = { cards: Card[]; possible: number; count: number; weight: number; total: number }
const inventory = new WeakMap<string[], { hidden: string[]; value: Holdings }>()
function visibleHoldings(owns: string[], hidden: string[]): Holdings {
  const prior = inventory.get(owns)
  if (prior?.hidden === hidden) return prior.value
  const cards = owns.map(cardById).filter((c): c is Card => !!c && !hidden.includes(c.group))
  let possible = 0,
    count = 0,
    weight = 0,
    total = 0
  for (const group of groupCards(cards)) {
    const set = getCollection(group[0].group)!
    if (!set.supply) {
      possible += collectionSize(set)
      count += group.length
    }
    const value = valueOfIds(group.map(c => c.id)).usd
    weight += value * marketStats(set.slug).change24h
    total += value
  }
  const value = { cards, possible, count, weight, total }
  inventory.set(owns, { hidden, value })
  return value
}
export function Demo({ exit, returning = false }: { exit: () => void; returning?: boolean }) {
  const [stored, set] = useState(demoSession)
  const current = React.useRef(stored)
  const session = useMemo(() => withDemoDefaults(stored), [stored])
  // One timer belongs to the disposable session. Changing screens or decks
  // keeps the original deadline. Exiting demo cancels all pending replies.
  useEffect(() => {
    const reply = nextReply(session)
    if (!reply) return
    const timer = setTimeout(
      () => {
        const latest = current.current
        const next = updateDemo(latest, { kind: 'reply', ...reply })
        if (next !== latest) {
          current.current = next
          set(next)
        }
      },
      Math.max(0, reply.due - Date.now())
    )
    return () => clearTimeout(timer)
  }, [session])
  const [initialTab, start] = useState(2)
  const [hidden, hide] = useState(false)
  const [day, theme] = useState(false)
  const account = session.decks.find(d => d.id === session.active)!
  const decks = useMemo(
    () =>
      session.decks.map(({ id, name, handle, avatar, owns, coins, hidden }) => {
        const { cards, possible, count, weight, total } = visibleHoldings(owns, hidden)
        const summary = {
          cardsUsd: total,
          value: usd(total + coins.reduce((n, c) => n + c.balance * c.price, 0)),
          progress: possible ? count / possible : 0,
          change: total ? weight / total : 0
        }
        return { id, name, handle, avatar, cards, summary }
      }),
    [session.decks]
  )
  const active = decks.find(d => d.id === account.id)!
  const events = useMemo(() => demoActivity(account), [account])
  function apply(action: DemoAction) {
    if (stored !== current.current) return false
    const next = updateDemo(session, action)
    if (next === session) return false
    current.current = next
    if (next.active !== session.active) start(4)
    set(next)
    return true
  }
  return (
    <Shell
      key={active.id}
      initialTab={initialTab}
      {...{ active, decks, events, hidden, hide }}
      coins={account.coins}
      change={id => apply({ kind: 'switch', id })}
      demo={{ returning, day, theme, remaining: packsLeft(session), account, exit, apply }}
    />
  )
}

// Home owns the snapshots across wallet teardown. Nothing is serialized or used for signing.
export class Previews extends Map<string, Pick<Deck, 'cards' | 'at' | 'sats' | 'balanceAt' | 'include' | 'avatar'>> {
  selecting?: string
  select(id: string) {
    this.selecting = id
  }
  clear() {
    super.clear()
    this.selecting = undefined
  }
}
export function Live({ previews, preview }: { previews: Previews; preview: () => void }) {
  useQuickActions()
  const connection = useNetInfo()
  const { walletUserId, activeProfile, selectedNetwork, storage, profilesSupported, switchProfile, addProfile } =
    useWallet()
  const [visits, visit] = useState(0)
  useFocusEffect(
    useCallback(() => {
      visit(n => n + 1)
    }, [])
  )
  const backupDue = useProfileToDo(visits)
  const unreadMessages = useMessagesSelector(s => s.unread)
  const { requests } = usePaymentRequests({ poll: true })
  const now = useNow()
  const paymentRequests = requests.filter(r => r.expiresAt > now).length
  const profiles = useProfiles()
  const [hidden, hide] = useHideBalance()
  const collection = useCollectibles()
  const {
    items,
    hidden: hiddenItems,
    refresh,
    chain,
    wallet,
    originator,
    loading,
    loaded,
    error,
    at: collectionAt,
    onOpen
  } = collection
  const [balance, setBalance] = useState<Snapshot>()
  const [quoteData, setPrice] = useState<{ price: number; at: number }>()
  const price = quoteData?.price
  const [complete, loadAll] = useState<string>()
  const closeHistory = useCallback(() => loadAll(undefined), [])
  const [reading, read] = useState(false)
  const current = profiles.profiles[activeProfile]
  const ready =
    !!wallet &&
    typeof walletUserId === 'number' &&
    storageMatchesNetwork(storage, selectedNetwork) &&
    profiles.active === activeProfile &&
    chain === selectedNetwork
  const key = [current?.identityKey, activeProfile, walletUserId, chain].join(':')
  const options = usePreferences(ready ? preferenceKey(chain, current?.identityKey) : undefined)
  const extension = useExtensionInventory(key, activeProfile, current?.identityKey, chain, options)
  const imported = extension?.cards
  const allCards = useMemo(
    () =>
      ready
        ? mergeInventory(
            items.map(item => walletCard(item, chain)),
            imported ?? [],
            hiddenItems.map(row => row.item.outpoint)
          )
        : [],
    [ready, items, chain, imported, hiddenItems]
  )
  const gifts = useMemo(
    () => allCards.filter(c => c.live?.holding.gift && !options?.prefs.opened.includes(c.id)),
    [allCards, options?.prefs.opened]
  )
  const cards = useMemo(() => {
    const visible = gifts.length ? allCards.filter(c => !gifts.includes(c)) : allCards
    const pins = options?.prefs.pins
    return pins?.length
      ? [...visible].sort((a, b) => Number(pins.includes(b.group)) - Number(pins.includes(a.group)))
      : visible
  }, [allCards, gifts, options?.prefs.pins])
  const [version, tick] = useState(0)
  useFocusEffect(
    useCallback(() => {
      if (!ready || !storage || !wallet || typeof walletUserId !== 'number') return
      let present = true
      onOpen()
      let pending = false
      const reload = async () => {
        if (pending) return
        pending = true
        read(true)
        const [sats, history] = await Promise.all([
          readWalletBalance(storage, walletUserId).catch(() => null),
          readHistory(
            (offset, limit) => wallet.listActions({ labels: [], limit, offset }, originator),
            complete === key ? Infinity : 50,
            () => present
          ).catch(() => null)
        ])
        pending = false
        if (!present) return
        const now = Date.now()
        setBalance(old => snapshot(key, old, sats, history, now))
        read(false)
      }
      void reload()
      const quote = () =>
        void getExchangeRate()
          .then(r => r.refreshed)
          .then(rate => {
            if (present) setPrice(rate ? { price: rate, at: Date.now() } : undefined)
          })
          .catch(() => {
            if (present) setPrice(undefined)
          })
      quote()
      const timer = setInterval(reload, 30000),
        rates = setInterval(quote, 300000)
      return () => {
        present = false
        clearInterval(timer)
        clearInterval(rates)
      }
      // A pull-to-refresh increments version and restarts the focused balance query.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ready, storage, walletUserId, wallet, originator, key, version, onOpen, complete])
  )
  const data = ready && balance?.key === key ? balance : undefined
  const coins: Currency[] =
    data?.sats == null
      ? []
      : [{ id: 'bsv', name: 'Bitcoin SV', ticker: 'BSV', balance: data.sats / 1e8, color: '#EAB300', price }]
  const snapshotKey = (identity?: string) => (identity ? chain + ':' + identity : undefined)
  const currentKey = snapshotKey(current?.identityKey)
  const prefs = options?.prefs
  useEffect(() => {
    if (!currentKey) return
    if (current?.protectedDeck) {
      previews.delete(currentKey)
      return
    }
    if (!ready || !prefs) return
    const prior = previews.get(currentKey)
    const good = loaded && !error
    previews.set(currentKey, {
      cards: good ? cards : (prior?.cards ?? []),
      at: good ? collectionAt : prior?.at,
      avatar: prefs.art,
      include: prefs.include,
      sats: data?.balanceError ? undefined : data?.sats,
      balanceAt: data?.balanceAt
    })
  }, [ready, currentKey, current?.protectedDeck, loaded, error, collectionAt, cards, previews, prefs, data])
  const decks: Deck[] = visibleProfiles(
    profiles.profiles.filter(p => !p.deleted),
    profiles,
    activeProfile
  )
    .map(p => ({
      id: String(p.index),
      tint: p.color && PROFILE_COLORS[p.color],
      name: p.name || 'Deck ' + (p.index + 1),
      cards: [],
      network: p.network,
      locked: p.protectedDeck,
      pinned: p.pinned,
      ...(p.index === activeProfile
        ? {
            cards,
            sats: data?.sats,
            balanceAt: data?.balanceAt,
            include: prefs?.include && !p.protectedDeck && !data?.balanceError,
            avatar: prefs?.art,
            albumCover: prefs?.albumCover,
            photo: prefs?.photo,
            pattern: prefs?.pattern,
            ...(prefs?.tint ? { tint: prefs.tint } : {})
          }
        : p.protectedDeck || p.network !== chain
          ? {}
          : previews.get(snapshotKey(p.identityKey) ?? '')),
      handle: p.identityKey?.slice(0, 12)
    }))
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned))
  const active = decks.find(d => d.id === String(activeProfile)) ?? { id: String(activeProfile), name: 'Wallet', cards }
  return (
    <Shell
      key={key}
      initialTab={previews.selecting === active.id ? 4 : 2}
      {...{ active, decks, coins, hidden, hide }}
      events={(data?.history?.events ?? []).map(e => ({ ...e, ...prefs?.notes[e.id] }))}
      change={id => {
        if (profiles.active === activeProfile) {
          previews.select(id)
          void switchProfile(Number(id))
        }
      }}
      live={{
        collection,
        extension,
        offline: connection.isConnected === false || connection.isInternetReachable === false,
        options,
        gifts,
        preview,
        balanceAt: data?.balanceAt,
        balanceError: data?.balanceError ?? false,
        priceAt: quoteData?.at,
        historyError: data?.historyError ?? false,
        historyLoading: !data || reading,
        historyTotal: data?.history?.total,
        closeHistory,
        loadAll: () => {
          loadAll(key)
          tick(n => n + 1)
        },
        retry: () => tick(n => n + 1),
        network: chain,
        folderKey: currentKey ? 'yours:folders:' + currentKey : undefined,
        profiles: profilesSupported,
        backupDue,
        unreadMessages,
        paymentRequests,
        addShared: addProfile,
        loading: loading || !loaded || !!extension?.loading,
        error,
        refresh: async () => {
          tick(n => n + 1)
          if (extension?.enabled) extension.retry()
          await refresh()
        }
      }}
    />
  )
}

import Sheet from '@bsv/expo-wallet-toolbox/ui/components/ui/Sheet'
import { HoldingActions, RestoreOrdinal } from './HoldingActions'
import { TokenRows } from './TokenRows'
import { MessagesOverlays } from '@/components/wallet/messages/MessagesScreen'
import { LiveCommunity } from './LiveCommunity'
import { cashDisplay, Annotation, Ledger, SavedRequests, useFiat } from './CashLedger'
import { MediaView } from './MediaView'
import { CollectionRoom, CardTools } from './CollectionRoom'
import { DeckStudio, Watchlist } from './DeckStudio'
import { FAUCET_URL } from '@/utils/tryOut'
import { BackupStatus } from './BackupStatus'
import { networkName } from '@/components/yours/network'
import { Tear } from './Wrapping'
import { Trend } from './Trend'
import { PagePosition, Position } from './PageState'
import { Tour, Bench, Templates } from './Tour'
import { FolderView } from './FolderView'
import { DemoCode, HistoryList, RecordView, AssetInfo } from './ActivityViews'
import { Chat, Community, Profile, Showcase } from './Social'
import { Featured, LaunchExtras, CreateDrop, Promote, Bids, Limits, Trades, Negotiate } from './MarketTools'
import { Blind, Portfolio, SetView, ItemInfo, SharePrint } from './CollectionTools'
import { deriveTint } from '@/showcase/lib/tint'
import { getCollection, getCollectible } from '@/showcase/lib/data/collections'
import { quote } from '@/showcase/lib/data/fees'
import { DeckRow, DeckBox } from './DeckBox'
import { useTheme } from '@bsv/expo-wallet-toolbox/core/theme/ThemeContext'
import React, { useState, useRef, useEffect, useCallback } from 'react'
import {
  View,
  Pressable,
  ScrollView,
  BackHandler,
  RefreshControl,
  Keyboard,
  KeyboardAvoidingView,
  Platform
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router, useFocusEffect, type Href } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import {
  RotateCcw,
  Info,
  QrCode,
  History,
  AtSign,
  ArrowLeft,
  ArrowUpRight,
  ArrowDownLeft,
  Bell,
  FolderPlus,
  Folder,
  Settings,
  BookOpen,
  Rows3,
  LayoutGrid,
  ScanLine,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  UserRound,
  Users,
  Moon,
  Sun,
  Send,
  Wallet,
  Repeat2,
  FlaskConical,
  ArrowRight,
  Layers,
  LockKeyhole,
  Download,
  Check,
  Plus,
  ShieldCheck
} from 'lucide-react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { ScanCode } from '@/components/browser/ScanCode'
import tabStore from '@/stores/TabStore'
import { formatHandlePrice } from '@/showcase/lib/data/handles'
import { SITES } from '@/showcase/lib/data/sign-ins'
import { isListed, listingPrice, itemOffers, marketStats } from '@/showcase/lib/data/market'
import { inboxFor } from './inbox'
import { liveDrop } from '@/showcase/lib/data/launchpad'
import { Drop, ReviewSheet, Booster, type Review } from './Mint'
import { CashTotal, DemoSend, DemoSwap, unitPrice } from './CashTools'
import { availableHandle, parseAmount } from './payments'
import { Legacy, ExtensionStatus } from './Legacy'
import { useAlerts, LiveWants, AlertsView } from './LiveAlerts'
import { OneSat, MarketInfo } from './OneSat'
import { Album } from './Album'
import { Glyph } from './Glyph'
import { Bamboo } from './Bamboo'
import { Art, Button, IconButton, T, Small, Row, Gradient, Palette, dark, light, row, spread, bsv, usd } from './UI'
import { Pills, Field, SearchBox, Gallery, Packs, EmptyDeck, Inspect } from './Browse'
import { type Activity, type Card, type Deck, matches, groupCards, coverFor } from './model'
import { catalogue, cardById, type DemoAction } from './demo'
import type { WalletView } from './Wallet'

export type Page = {
  title: string
  kind:
    | 'room'
    | 'portfolio'
    | 'requests'
    | 'studio'
    | 'watchlist'
    | 'createDrop'
    | 'promote'
    | 'bids'
    | 'counter'
    | 'proposal'
    | 'people'
    | 'chat'
    | 'tour'
    | 'bench'
    | 'templates'
    | 'backup'
    | 'profile'
    | 'showcase'
    | 'blind'
    | 'set'
    | 'hidden'
    | 'limit'
    | 'sheet'
    | 'card'
    | 'booster'
    | 'pack'
    | 'access'
    | 'devices'
    | 'settings'
    | 'legacy'
    | 'send'
    | 'receive'
    | 'swap'
    | 'activity'
    | 'record'
    | 'cards'
    | 'deck'
    | 'folder'
    | 'notifications'
    | 'price'
    | 'person'
    | 'folderView'
    | 'folders'
    | 'coin'
    | 'scan'
    | 'sites'
    | 'handle'
    | 'addDeck'
    | 'newDeck'
    | 'editDeck'
    | 'wants'
    | 'watching'
    | 'orders'
  receipt?: Activity
  recipient?: string
  card?: Card
  deck?: Deck
  cards?: Card[]
  id?: string
}
type Folders = Record<string, string[]>
export function Shell({ initialTab = 2, active, decks, coins, events, change, hidden, hide, demo, live }: WalletView) {
  const { isDark, setThemeMode } = useTheme()
  const day = demo ? demo.day : !isDark
  const theme = (next: boolean) => (demo ? demo.theme(next) : setThemeMode(next ? 'light' : 'dark'))
  const base = day ? light : dark
  const [tab, select] = useState(initialTab)
  const [notice, notify] = useState<{ title: string; body?: string; action?: string; done?: () => void }>()
  const [review, setReview] = useState<Review>()
  const [stack, setStack] = useState<(Page & { position?: PagePosition })[]>([])
  const viewingHistory = stack.some(p => p.kind === 'activity' || p.kind === 'portfolio')
  const closeHistory = live?.closeHistory
  useEffect(() => {
    if (!viewingHistory) closeHistory?.()
  }, [closeHistory, viewingHistory])
  const [keyboard, typing] = useState(() => Keyboard.isVisible())
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => typing(true))
    const hide = Keyboard.addListener('keyboardDidHide', () => typing(false))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])
  // The shell remounts on a deck or network change. Preserve only browsing
  // state between sections, never payment drafts or an in-progress review.
  const [positions] = useState(() => Array.from({ length: 5 }, () => new PagePosition()))
  const rootPosition = positions[tab]
  const position = stack.at(-1)?.position ?? (stack.length ? undefined : rootPosition)
  const [view, setView] = useState(2)
  const [filter, setFilter] = useState('Sets')
  const [market, setMarket] = useState('Catalog')
  const [queries, setQueries] = useState<Record<number, string>>({})
  const query = queries[tab] ?? ''
  const search = useCallback((text: string) => setQueries(old => ({ ...old, [tab]: text })), [tab])
  const [adding, setAdding] = useState(false)
  const [input, edit] = useState('')
  const [cashFeed, setCashFeed] = useState('Coins')
  const priceInput = parseAmount(input, 8)
  const [scanning, scan] = useState(false)
  const [storedFolders, save] = useState<Folders>({})
  const folders = demo?.account.folders ?? storedFolders
  const [term, billing] = useState<'monthly' | 'yearly'>('monthly')
  const [scrolled, fold] = useState(false)
  // Community owns its scroll view, so it never inherits the previous tab's compact bar.
  const embeddedCommunity = !!live && !stack.length && tab === 1
  const compact = scrolled && !embeddedCommunity
  const [refreshing, refresh] = useState(false)
  const scroll = useRef<ScrollView>(null)
  const { top, bottom } = useSafeAreaInsets()
  const titles = ['Catalog', 'Community', 'Collection', 'Cash', active.name]
  const page = stack.at(-1),
    account = demo?.account,
    card = page?.card
  const colors = card?.colors ?? (page?.kind === 'set' ? getCollection(page.id!)?.palette.stops : undefined)
  const tint = colors?.length
    ? deriveTint(colors, { mode: day ? 'light' : 'dark', intensity: card ? 1 : 0.6 })
    : undefined
  const c = tint
    ? {
        ...base,
        bg: tint.background,
        raised: tint.raised,
        surface: tint.surface,
        line: tint.border,
        muted: tint.mutedForeground,
        text: tint.foreground,
        green: tint.accent,
        accent: tint.raised
      }
    : base
  const storageKey = live?.folderKey
  const [material, setMaterial] = useState('Gloss')
  useEffect(() => {
    let open = true
    if (storageKey)
      void AsyncStorage.getItem(storageKey + ':finish')
        .then(v => {
          if (open && v) setMaterial(v)
        })
        .catch(() => {})
    return () => {
      open = false
    }
  }, [storageKey])
  const finish = account?.finish ?? material
  const saveFinish = (id: string) => {
    if (demo) demo.apply({ kind: 'finish', id })
    else if (storageKey) {
      setMaterial(id)
      void AsyncStorage.setItem(storageKey + ':finish', id).catch(() => notify({ title: 'Could not save finish' }))
    }
  }
  useEffect(() => {
    let ok = true
    if (storageKey)
      void AsyncStorage.getItem(storageKey)
        .then(value => {
          if (ok && value) save(JSON.parse(value))
        })
        .catch(() => notify({ title: 'Could not load folders' }))
    return () => {
      ok = false
    }
  }, [storageKey])
  function saveFolders(next: Folders, rename?: { from: string; to: string }) {
    if (!demo) save(next)
    if (demo) demo.apply({ kind: 'folders', id: active.id, folders: next, rename })
    if (storageKey)
      void AsyncStorage.setItem(storageKey, JSON.stringify(next)).catch(() =>
        notify({ title: 'Could not save folders' })
      )
  }
  const reset = useCallback(() => {
    edit('')
  }, [])
  React.useLayoutEffect(() => {
    const y = position?.offset ?? 0
    scroll.current?.scrollTo({ y, animated: false })
  }, [position, stack])
  function go(next: Page) {
    reset()
    const position = new PagePosition()
    setStack(s => [...s, { ...next, position }])
  }
  const back = useCallback(() => {
    reset()
    setStack(s => s.slice(0, -1))
  }, [reset])
  const switchTab = useCallback(
    (n: number) => {
      reset()
      if (n === tab && !stack.length) {
        positions[n].scrollTo(0)
        scroll.current?.scrollTo({ y: 0, animated: true })
      }
      select(n)
      setStack([])
    },
    [reset, positions, tab, stack.length]
  )
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (stack.length) {
          back()
          return true
        }
        if (query) {
          search('')
          return true
        }
        if (tab !== 2) {
          switchTab(2)
          return true
        }
        return false
      })
      return () => sub.remove()
    }, [stack.length, query, tab, back, switchTab, search])
  )
  const openingSite = useRef(false)
  const openSite = async (url: string) => {
    if (!live || openingSite.current) return
    openingSite.current = true
    try {
      await tabStore.initializeTabs()
      tabStore.newTab(url)
      router.push('/browser')
    } catch {
      notify({ title: 'Couldn’t open browser', body: 'Please try again.' })
    } finally {
      openingSite.current = false
    }
  }
  const liveRoute = (route: Href) => () => {
    if (live) router.push(route)
  }
  const receive = () => (demo ? go({ kind: 'receive', title: 'Receive' }) : liveRoute('/pay?direction=get')())
  function send(item?: Card, recipient?: string) {
    if (demo)
      go({ kind: 'send', title: 'Send', card: item, recipient, id: page?.kind === 'coin' ? page.id : undefined })
    else liveRoute('/pay')()
  }
  const activity = () => go({ kind: 'activity', title: 'Activity' })
  const show = (item: Card, deck?: Deck) => go({ kind: 'card', title: item.name, card: item, deck })
  const gallery = (items: Card[], deck?: Deck, list = false) => (
    <Gallery cards={items} open={item => show(item, deck)} list={list} />
  )
  const options = live?.options
  const unit = options?.prefs.unit ?? 'Auto'
  const fx = useFiat(live?.network === 'main' ? unit : undefined)
  const formatted =
    active.sats === undefined
      ? undefined
      : cashDisplay(active.sats, unit, live?.network === 'main' ? coins[0]?.price : undefined, fx?.value)
  const packs = account?.packs ?? live?.gifts.map(item => item.id) ?? []
  const notices = React.useMemo(() => (account ? inboxFor(account) : []), [account])
  const alerts = useAlerts(options, events, active.cards, live?.gifts, hidden)
  const wants = () => go({ kind: 'wants', title: 'Wants' })
  const unread = demo ? notices.filter(n => !n.read).length : alerts.unread
  const avatar = (d: Deck) => d.cards.find(item => item.id === d.avatar) ?? d.cards[0]
  const settings = () => go({ kind: 'settings', title: 'Settings' })
  const closed = () => {
    reset()
    setStack([])
  }
  const coin = coins.find(a => a.id === page?.id) ?? coins[0]
  const receipt = () =>
    setStack([
      { kind: 'record', id: 'demo-' + account!.events.length, title: page?.kind === 'swap' ? 'Swap complete' : 'Sent' }
    ])
  const money = (value: string) => (hidden ? '••••' : value)
  const total =
    coins.length && coins.every(a => a.price !== undefined)
      ? usd(coins.reduce((sum, a) => sum + a.balance * a.price!, 0))
      : undefined
  const action = (a: DemoAction, done = closed) => {
    if (!demo) return
    if (demo.apply(a)) {
      done()
      return
    }
    setReview({ error: 'Check the amount, balance and current owner.' })
  }
  function confirm(a: DemoAction, message: string, done = closed) {
    Keyboard.dismiss()
    if (demo) setReview({ intent: a, message, done })
  }
  const openBooster = (id: string) => {
    reset()
    setStack([{ kind: 'booster', id, title: 'Open a pack', position: new PagePosition() }])
  }
  const title = page?.title ?? (tab === 4 ? 'Decks' : titles[tab])
  const own =
    card && !card.market && (account ? account.owns.includes(card.id) : active.cards.some(item => item.id === card.id))
  const sealed = card && account?.packs.includes(card.id)
  const foreign = page?.deck && page.deck.id !== active.id
  const original = card && demo ? getCollectible(card.id) : undefined
  const offer = card && account && !account.closed.includes('bid:' + card.id) ? itemOffers(card.id)[0] : undefined
  const price = original && isListed(original) ? listingPrice(original) : undefined
  const tools = account ? { account, active, show, action, confirm, go, back } : undefined
  const folderRows = (item?: Card) =>
    Object.entries(folders).map(([name, ids]) => {
      const saved = item && ids.includes(item.id)
      const contents = active.cards.filter(a => ids.includes(a.id))
      return (
        <Row
          key={name}
          title={name}
          icon={saved ? Check : Folder}
          detail={contents.length === 1 ? '1 card' : contents.length + ' cards'}
          onPress={() =>
            item
              ? saveFolders({ ...folders, [name]: saved ? ids.filter(id => id !== item.id) : [...ids, item.id] })
              : go({ kind: 'folderView', title: name, id: name })
          }
        />
      )
    })
  function sets(items: Card[], list = false) {
    const groups = groupCards(items)
    const covers = groups.map(s => ({
      ...(s.find(i => i.id === options?.prefs.covers[i.group]) ?? coverFor(s)),
      name: s[0].set
    }))
    return (
      <Gallery
        cards={covers}
        list={list}
        caption={item => groups.find(s => s[0].group === item.group)!.length + ' cards'}
        open={item =>
          account
            ? go({ kind: 'set', title: item.set, id: item.group })
            : go({ kind: 'cards', title: item.set, cards: groups.find(s => s[0].group === item.group) })
        }
      />
    )
  }
  function openActivity(id: string) {
    const packId = events.find(e => e.id === id)?.packId
    if (packId && packs.includes(packId)) go({ kind: 'pack', id: packId, title: 'Open a pack' })
    else go({ kind: 'record', id, receipt: events.find(e => e.id === id), title: 'Activity details' })
  }
  const history = (
    <>
      {live?.historyError && (
        <>
          <T accessibilityRole="alert">
            Couldn’t refresh activity. {events.length ? 'Showing the last available records.' : ''}
          </T>
          <Button label="Retry activity" disabled={live.historyLoading} onPress={live.retry} />
        </>
      )}
      {live && !live.historyError && live.historyLoading && !events.length && <T>Loading activity…</T>}
      {live && page?.kind === 'activity' && live.historyTotal !== undefined && live.historyTotal > events.length && (
        <>
          <T>
            Showing the latest {events.length} of {live.historyTotal}. Load all records to search and export your full
            history.
          </T>
          <Button
            label={live.historyLoading ? 'Loading…' : 'Load all transactions'}
            disabled={live.historyLoading}
            onPress={live.loadAll}
          />
        </>
      )}
      <HistoryList
        incomplete={!!live && (live.historyError || live.historyTotal !== events.length)}
        pending={!!live && (live.historyLoading || live.historyError)}
        events={
          account && page?.kind === 'coin'
            ? events.filter(e => (e.assetId === coin.id && !!e.amount) || e.credit?.assetId === coin.id)
            : !page && tab === 3 && account
              ? events.filter(e => (cashFeed === 'Coins' ? !!e.assetId && !!e.amount : !!e.cardId || !!e.packId))
              : events
        }
        hidden={hidden}
        full={page?.kind === 'activity'}
        open={openActivity}
      />
      {live && page?.kind !== 'activity' && <Button label="All activity" onPress={activity} />}
    </>
  )
  const switchTo = (deck: Deck) => (
    <DeckRow
      deck={deck}
      selected={false}
      hidden={hidden}
      change={() => change(deck.id)}
      preview={page?.kind === 'deck' ? undefined : () => go({ kind: 'deck', title: deck.name, deck })}
    />
  )
  const receiveAndSend = (
    <View style={row}>
      <Button primary style={{ flex: 1 }} label="Send" icon={ArrowUpRight} onPress={() => send()} />
      <Button style={{ flex: 1 }} label="Receive" icon={ArrowDownLeft} onPress={receive} />
      {account && (
        <IconButton
          icon={Repeat2}
          label="Swap"
          onPress={() => go({ kind: 'swap', title: 'Swap', id: page?.kind === 'coin' ? page.id : undefined })}
        />
      )}
    </View>
  )
  function collectionResults() {
    const term = query.toLowerCase().trim()
    const folderMatches = new Set(
      Object.entries(folders)
        .filter(([name]) => name.toLowerCase().includes(term))
        .flatMap(([, ids]) => ids)
    )
    const groups = decks.flatMap(deck => {
      const byName = [deck.name, deck.handle].some(v => v?.toLowerCase().includes(term))
      const results = byName
        ? deck.cards
        : deck.cards.filter(item => matches(item, term) || (deck.id === active.id && folderMatches.has(item.id)))
      if (!byName && !results.length) return []
      return [
        <View style={{ gap: 10 }} key={deck.id}>
          {deck.id === active.id ? (
            <Small>{deck.name}</Small>
          ) : (
            <Row
              icon={BookOpen}
              title={deck.name}
              detail="View deck · Read only"
              onPress={() => go({ kind: 'deck', title: deck.name, deck })}
            />
          )}
          {results.length
            ? gallery(results, deck, view === 1)
            : deck.id === active.id && <T color={c.muted}>No cards in this deck.</T>}
        </View>
      ]
    })
    return groups.length ? (
      groups
    ) : (
      <>
        <T color={c.muted}>No matches in the available decks.</T>
        <Button label="Clear search" onPress={() => search('')} />
      </>
    )
  }
  function contents() {
    if (page)
      switch (page.kind) {
        case 'room':
          return (
            options && (
              <CollectionRoom
                key={active.cards.map(i => i.id).join(',')}
                cards={active.cards}
                options={options}
                market={live?.network === 'main'}
                hidden={hidden}
                open={item => show(item)}
              />
            )
          )
        case 'portfolio':
          return (
            options &&
            live && <Ledger {...{ live, active, events, decks, hidden, options, unit }} showHistory={activity} />
          )
        case 'requests':
          return options && live && <SavedRequests options={options} network={live.network} />
        case 'studio':
          return options && <DeckStudio {...{ options, active, decks, finish, saveFinish }} />
        case 'watchlist':
          return options && live && <Watchlist options={options} hidden={hidden} network={live.network} />
        case 'createDrop':
          return tools && <CreateDrop {...tools} />
        case 'promote':
          return tools && <Promote {...tools} />
        case 'bids':
          return tools && <Bids {...tools} />
        case 'counter':
        case 'proposal':
          return tools && <Negotiate {...tools} counter={page.kind === 'counter'} handle={page.id!} />
        case 'blind':
          return tools && <Blind {...tools} />
        case 'set':
          return tools && <SetView {...tools} slug={page.id!} />
        case 'sheet':
          return account && <SharePrint cards={page.cards ?? []} title={title} />
        case 'hidden':
          return (
            account && (
              <>
                {!account.hidden.length && <T>No hidden sets</T>}
                {account.hidden.map(id => (
                  <Row
                    key={id}
                    title={getCollection(id)?.name ?? id}
                    amount="Show"
                    onPress={() => action({ kind: 'hide', id }, () => {})}
                  />
                ))}
              </>
            )
          )
        case 'limit':
          return (
            account && (
              <>
                <T>{card?.name ?? getCollection(page.id!)?.name}</T>
                <Field numeric label="Maximum BSV" value={input} onChange={edit} />
                <T color={c.muted}>Price alerts and standing bids are simulated. See matches in Wants.</T>
                {[false, true].map(bid => (
                  <Button
                    key={String(bid)}
                    label={bid ? 'Place standing bid' : 'Watch price'}
                    disabled={!priceInput}
                    onPress={() =>
                      action(
                        {
                          kind: 'limit',
                          scope: card ? 'item' : 'set',
                          id: card?.id ?? page.id!,
                          bid,
                          ceiling: priceInput!
                        },
                        back
                      )
                    }
                  />
                ))}
              </>
            )
          )
        case 'record':
          return (
            <>
              <RecordView
                event={events.find(e => e.id === page.id) ?? page.receipt}
                account={live ? active.name + ' · ' + networkName(live.network) : undefined}
                demo={!!demo}
                show={show}
                hidden={hidden}
              />
              {options && page.id && <Annotation key={page.id} options={options} id={page.id} />}
            </>
          )
        case 'activity':
          return history
        case 'notifications':
          return demo ? (
            <>
              {!notices.length && <T color={c.muted}>No notifications yet</T>}
              {!!unread && (
                <View style={spread}>
                  <T color={c.green}>{unread} unread</T>
                  <Button
                    small
                    label="Mark all read"
                    icon={Check}
                    onPress={() => action({ kind: 'read', id: 'all' }, () => {})}
                  />
                </View>
              )}
              {notices.map(n => (
                <Row
                  key={n.id}
                  icon={Bell}
                  title={n.title}
                  detail={n.body}
                  amount={n.read ? undefined : 'Unread'}
                  onPress={() => {
                    if (!n.read) demo.apply({ kind: 'read', id: n.id })
                    if ('prices' in n) {
                      go({ kind: 'wants', title: 'Wants' })
                      return
                    }
                    if ('record' in n) {
                      openActivity(n.record)
                      return
                    }
                    const item = n.collectibleId && cardById(n.collectibleId)
                    const set = n.collection && getCollection(n.collection)
                    if (item) show(item)
                    else if (set) go({ kind: 'set', id: set.slug, title: set.name })
                    else if (n.kind === 'trade' || n.kind === 'drop') {
                      setMarket(n.kind === 'trade' ? 'Trades' : 'Launchpad')
                      switchTab(0)
                    } else activity()
                  }}
                />
              ))}
            </>
          ) : (
            options && (
              <AlertsView
                options={options}
                alerts={alerts}
                wants={live?.network === 'main' ? wants : undefined}
                open={n => {
                  if (n.gift) go({ kind: 'pack', id: n.gift, title: 'Open a gift' })
                  else if (n.card) show(n.card)
                  else if (n.event) openActivity(n.event)
                }}
              />
            )
          )
        case 'sites':
          return (
            account && (
              <>
                <T color={c.muted}>Sample sign-ins for {active.name}. No websites are contacted.</T>
                {SITES.map(site => {
                  const connected = account.signedIn.includes(site.id)
                  return (
                    <Row
                      key={site.id}
                      title={site.name}
                      icon={Globe}
                      detail={site.domain + ' · ' + site.sees}
                      amount={connected ? 'Signed in' : 'Sign in'}
                      onPress={() =>
                        confirm(
                          { kind: 'site', id: site.id },
                          connected
                            ? 'Sign out of ' + site.name + '?'
                            : 'Share ' + site.sees.toLowerCase() + ' with ' + site.name + '?',
                          () => {}
                        )
                      }
                    />
                  )
                })}
              </>
            )
          )
        case 'handle': {
          const check = availableHandle(input, decks, active.id)
          const bsvCoin = account?.coins.find(c => c.id === 'bsv')
          const cost = check.ok && bsvCoin ? Math.round((check[term] / bsvCoin.price) * 1e8) / 1e8 : 0
          const affordable = !!bsvCoin && bsvCoin.balance >= cost
          return (
            account && (
              <>
                <Small>Current handle</Small>
                <T size={22} weight="bold">
                  {account.handle}
                </T>
                <Field label="Choose a name" value={input} onChange={edit} />
                <Pills
                  labels={['Monthly', 'Yearly']}
                  value={term === 'monthly' ? 'Monthly' : 'Yearly'}
                  choose={s => billing(s === 'Monthly' ? 'monthly' : 'yearly')}
                />
                {check.ok ? (
                  <>
                    <T>
                      {check.name}@yours.org · {formatHandlePrice(check[term])} {term}
                    </T>
                    <Button
                      disabled={!affordable}
                      label={affordable ? 'Review handle' : 'Insufficient BSV balance'}
                      primary
                      onPress={() =>
                        confirm(
                          { kind: 'handle', id: input, term },
                          'Pay ' +
                            bsv(cost) +
                            ' (' +
                            formatHandlePrice(check[term]) +
                            ') for ' +
                            check.name +
                            '@yours.org · ' +
                            term +
                            '?'
                        )
                      }
                    />
                  </>
                ) : (
                  <T color={c.muted}>{check.error}</T>
                )}
              </>
            )
          )
        }
        case 'addDeck':
          return (
            live?.profiles && (
              <>
                <T size={17} weight="bold">
                  Choose how to back up this deck
                </T>
                <Row
                  icon={Layers}
                  title="Shared recovery phrase"
                  detail={
                    'Use the first wallet’s phrase on ' +
                    networkName(live.network) +
                    '. The new deck has its own address.'
                  }
                  onPress={
                    adding
                      ? undefined
                      : () => {
                          setAdding(true)
                          void live
                            .addShared()
                            .catch(() =>
                              notify({ title: 'Could not open the new deck', body: 'Check Decks before trying again.' })
                            )
                            .finally(() => setAdding(false))
                        }
                  }
                />
                <Row
                  icon={KeyRound}
                  title="Create independent wallet"
                  detail="Choose a network and save a separate recovery phrase."
                  onPress={adding ? undefined : liveRoute('/auth/independent')}
                />
                <Row
                  icon={Download}
                  title="Restore wallet"
                  detail="Use an existing recovery phrase or Yours backup."
                  onPress={adding ? undefined : liveRoute('/auth/restore')}
                />
                {adding && <T accessibilityLiveRegion="polite">Creating deck…</T>}
              </>
            )
          )
        case 'newDeck':
        case 'editDeck': {
          const duplicateName = decks.some(
            d =>
              (page.kind === 'newDeck' || d.id !== active.id) &&
              [d.name, d.id].some(n => n.toLowerCase() === input.trim().toLowerCase())
          )
          return (
            account && (
              <>
                <Field label="Deck name" value={input} onChange={edit} />
                {duplicateName && <T color={c.muted}>A deck with this name already exists.</T>}
                {input.trim().length > 32 && <T color={c.muted}>Use at most 32 characters.</T>}
                <Button
                  label={title}
                  primary
                  disabled={!input.trim() || input.trim().length > 32 || duplicateName}
                  onPress={() => action({ kind: page.kind === 'newDeck' ? 'create' : 'rename', id: input })}
                />
              </>
            )
          )
        }
        case 'wants':
          return tools ? (
            <Limits {...tools} />
          ) : (
            options && <LiveWants options={options} alerts={alerts} open={item => show(item)} />
          )
        case 'watching':
          return (
            account &&
            sets(
              catalogue.filter(item => account.watching.includes(item.group) && !account.hidden.includes(item.group))
            )
          )
        case 'orders':
          return (
            account && (
              <>
                {['Listings', 'Offers'].map(label => {
                  const entries = Object.entries(label === 'Listings' ? account.listings : account.offers)
                  return (
                    <View style={{ gap: 10 }} key={label}>
                      <Small>{label}</Small>
                      {!entries.length && <T color={c.muted}>None open</T>}
                      {entries.map(([id, n]) => (
                        <Row
                          key={id}
                          title={cardById(id)!.name}
                          art={cardById(id)}
                          amount={bsv(n)}
                          onPress={() => show(cardById(id)!)}
                        />
                      ))}
                    </View>
                  )
                })}
              </>
            )
          )
        case 'legacy':
          return live?.profiles && <Legacy extension={live.extension} />
        case 'tour':
          return (
            demo && (
              <Tour
                finish={() => {
                  setMarket('Catalog')
                  switchTab(0)
                }}
              />
            )
          )
        case 'bench':
          return tools && <Bench {...tools} />
        case 'templates':
          return demo && <Templates />
        case 'backup':
          if (live) return <BackupStatus />
          return (
            demo && (
              <>
                <Bamboo height={72} />
                <T size={24} weight="heavy">
                  Back up each independent wallet
                </T>
                <T>
                  This sample deck has no recovery phrase. After setup, open Settings and choose Backup and recovery.
                  Keep the original phrase and derivation settings for each wallet.
                </T>
                <Button
                  label="Preview blank cards"
                  onPress={() => go({ kind: 'templates', title: 'Backup card templates' })}
                />
              </>
            )
          )
        case 'access':
          return (
            live && (
              <>
                <Small>Connections</Small>
                <Row
                  icon={Globe}
                  title="Signed-in apps"
                  detail="Review or disconnect sites"
                  onPress={liveRoute('/connections')}
                />
                <Row
                  icon={LockKeyhole}
                  title="Wallet access"
                  detail="Permissions and spending limits"
                  onPress={liveRoute('/wallet-access')}
                />
                <Row icon={EyeOff} title="Blocked apps" onPress={liveRoute('/blocked-apps')} />
                <Row icon={History} title="Approval history" onPress={liveRoute('/approvals')} />
                <Row
                  icon={Users}
                  title="Who can request payments"
                  onPress={liveRoute('/payment-request-permissions')}
                />
              </>
            )
          )
        case 'devices':
          return (
            live && (
              <>
                <Small>Devices and trust</Small>
                <Row
                  icon={Layers}
                  title="Your devices"
                  detail="Review computers and copy a wallet"
                  onPress={liveRoute('/your-devices')}
                />
                <Row
                  icon={QrCode}
                  title="Pair a device"
                  detail="Connect to a trusted computer"
                  onPress={() => scan(true)}
                />
                <Row
                  icon={ShieldCheck}
                  title="Trust settings"
                  detail="Review who can verify identities"
                  onPress={liveRoute('/trust')}
                />
              </>
            )
          )
        case 'settings':
          return (
            <>
              {live && (
                <>
                  <Small>Security</Small>
                  <Row
                    title="Device security"
                    detail="App lock, payment approval and privacy"
                    icon={LockKeyhole}
                    onPress={liveRoute('/wallet/security' as Href)}
                  />
                  <Row
                    icon={Layers}
                    title="Devices and trust"
                    detail="Pair, copy or review devices"
                    onPress={() => go({ kind: 'devices', title: 'Devices and trust' })}
                  />
                  <Row
                    icon={KeyRound}
                    title="Backup and recovery"
                    detail={live.backupDue ? 'Check your backup · Review recovery options' : 'Recovery words, printed shares and wallet files'}
                    onPress={() => go({ kind: 'backup', title: 'Backup and recovery' })}
                  />
                  <Row
                    icon={Settings}
                    title="Wallet preferences"
                    detail="Security checkup, currency, network and advanced settings"
                    onPress={liveRoute('/wallet/settings')}
                  />
                </>
              )}
              <Small>Appearance and privacy</Small>
              <Row icon={day ? Moon : Sun} title={day ? 'Dark mode' : 'Light mode'} onPress={() => theme(!day)} />
              <Row
                icon={hidden ? Eye : EyeOff}
                title={hidden ? 'Show balances' : 'Hide balances'}
                onPress={() => hide(!hidden)}
              />
              {live ? (
                <>
                  <Small>Wallet · {networkName(live.network)}</Small>
                  <Row icon={Globe} title="Browser" detail="Open dApps and sign in" onPress={liveRoute('/browser')} />
                  <Row icon={BookOpen} title="Try demo" detail="Start a fresh sample session" onPress={live.preview} />
                  <Row
                    icon={ShieldCheck}
                    title="Connected apps"
                    detail="Sign-ins, spending limits and blocked apps"
                    onPress={() => go({ kind: 'access', title: 'Connected apps' })}
                  />
                  <Row
                    icon={History}
                    title="Transaction tools"
                    detail="Pending payments and technical details"
                    onPress={liveRoute('/wallet')}
                  />
                  <Row
                    icon={Wallet}
                    title="Asset details"
                    detail="Tokens, hidden collectibles and approvals"
                    onPress={liveRoute('/assets')}
                  />
                  <Small>Decks and wallets</Small>
                  {options ? (
                    <Row
                      icon={UserRound}
                      title="Customize deck"
                      detail="Profile, avatar, appearance and order"
                      onPress={() => go({ kind: 'studio', title: 'Customize deck' })}
                    />
                  ) : (
                    <Row icon={UserRound} title="Profile and avatar" onPress={liveRoute('/profile')} />
                  )}
                  {live.profiles && (
                    <>
                      <Row
                        icon={BookOpen}
                        title="Move from extension"
                        detail="Sync collectibles and check older addresses"
                        onPress={() => go({ kind: 'legacy', title: 'Move from extension' })}
                      />
                      <Row
                        icon={Users}
                        title="Manage decks"
                        detail="Order, visibility and lock settings"
                        onPress={liveRoute('/manage-profiles')}
                      />
                      <Row
                        icon={Plus}
                        title="Create independent wallet"
                        detail="New recovery phrase and network"
                        onPress={liveRoute('/auth/independent')}
                      />
                      <Row icon={Download} title="Import independent wallet" onPress={liveRoute('/auth/restore')} />
                    </>
                  )}
                </>
              ) : (
                <>
                  <Row
                    title="Profile and avatar"
                    icon={UserRound}
                    onPress={() => go({ kind: 'profile', title: 'Profile and avatar' })}
                  />
                  <Row
                    title="Public showcase"
                    icon={Eye}
                    onPress={() => go({ kind: 'showcase', title: active.name })}
                  />
                  <Row
                    icon={UserRound}
                    title="Change handle"
                    detail={account?.handle}
                    onPress={() => go({ kind: 'handle', title: 'Your handle' })}
                  />
                  <Row icon={Globe} title="Sign-ins" onPress={() => go({ kind: 'sites', title: 'Sign-ins' })} />
                  <Row
                    title="Hidden collections"
                    icon={EyeOff}
                    amount={String(account!.hidden.length)}
                    onPress={() => go({ kind: 'hidden', title: 'Hidden collections' })}
                  />
                  <Row
                    title="Keep it running"
                    detail="Add a one-cent demo tip to purchases"
                    amount={account!.tips ? 'On' : 'Off'}
                    onPress={() => action({ kind: 'tips', id: active.id }, () => {})}
                  />
                  <Row
                    icon={KeyRound}
                    title="Keys and backup"
                    onPress={() => go({ kind: 'backup', title: 'Keys and backup' })}
                  />
                  <Row icon={BookOpen} title="Replay intro" onPress={() => go({ kind: 'tour', title: 'Welcome' })} />
                  <Row icon={Settings} title="Demo bench" onPress={() => go({ kind: 'bench', title: 'Demo bench' })} />
                  <T color={c.muted}>Keys, dApps and network settings are available after setup.</T>
                  <Button label={demo!.returning ? 'Back to wallet' : 'Set up wallet'} onPress={demo!.exit} />
                </>
              )}
            </>
          )
        case 'deck':
          return (
            page.deck && (
              <>
                <T color={c.muted}>
                  Read only · {active.name} stays active.{' '}
                  {page.deck.at ? 'Last seen ' + new Date(page.deck.at).toLocaleString() : ''}
                  {page.deck.sats !== undefined && !hidden ? ' · ' + page.deck.sats + ' sats' : ''}
                </T>
                <DeckBox deck={page.deck} finish="Gloss" collection={back} onOpen={item => show(item, page.deck)} />
                {switchTo(page.deck)}
                {page.deck.cards.length ? (
                  gallery(page.deck.cards, page.deck)
                ) : (
                  <T>{page.deck.at || demo ? 'No cards in this deck.' : 'Switch to load this deck.'}</T>
                )}
              </>
            )
          )
        case 'cards': {
          const group = page.cards?.[0]?.group
          const stats =
            account && group && page.cards?.every(item => item.group === group) ? marketStats(group) : undefined
          return (
            <>
              {stats && group && account && (
                <>
                  <View style={spread}>
                    <T weight="bold">Floor {bsv(stats.floor)}</T>
                    <T color={c.muted}>{stats.listed} listed</T>
                  </View>
                  <Small>Volume · 30 days</Small>
                  <Trend label="Market volume history" unit="bsv" series={stats.history} />
                  <Button
                    label={account.watching.includes(group) ? 'Stop watching' : 'Watch this set'}
                    onPress={() => action({ kind: 'watch', id: group }, () => {})}
                  />
                </>
              )}
              {gallery(page.cards ?? [], page.deck)}
            </>
          )
        }
        case 'folder':
          return (
            <>
              <Field value={input} onChange={edit} label="Folder name" />
              <Button
                label="Create folder"
                primary
                disabled={!input.trim() || Object.hasOwn(folders, input.trim()) || input.length > 50}
                onPress={() => {
                  saveFolders({ ...folders, [input.trim()]: page.card ? [page.card.id] : [] })
                  setFilter('Folders')
                  setView(0)
                  back()
                }}
              />
            </>
          )
        case 'folderView': {
          const name = page.id!
          return (
            <FolderView
              name={name}
              cards={active.cards}
              folders={folders}
              show={show}
              close={back}
              save={(next, to) => saveFolders(next, to ? { from: name, to } : undefined)}
              trading={account?.forTrade.includes(name)}
              toggle={account ? () => action({ kind: 'tradeFolder', id: name }, () => {}) : undefined}
            />
          )
        }
        case 'folders':
          return (
            <>
              {folderRows(card)}
              <Button
                label="New folder"
                icon={FolderPlus}
                onPress={() => go({ kind: 'folder', title: 'New folder', card })}
              />
            </>
          )
        case 'booster':
          return tools && <Booster key={page.id} {...tools} id={page.id!} another={openBooster} />
        case 'pack': {
          const packId = page.id ?? packs[0]
          if (live) {
            const item = live.gifts.find(g => g.id === packId)
            if (!item || !options) return <T>Gift unavailable. Refresh Collection to check your deliveries.</T>
            return (
              <>
                <Small>Delivered to {active.name}</Small>
                <T>You already own this collectible. Swipe across the seal to reveal it.</T>
                <Tear
                  key={packId}
                  preview={item}
                  open={() => {
                    options.save({ opened: [...new Set([...options.prefs.opened, packId])] })
                    setStack(s => [
                      ...s.slice(0, -1),
                      { kind: 'card', title: item.name, card: item, position: new PagePosition() }
                    ])
                  }}
                />
              </>
            )
          }
          return (
            account && (
              <>
                {!!account.giftNotes[packId] && <T>{account.giftNotes[packId]}</T>}
                <Tear
                  preview={cardById(packId)}
                  open={() => {
                    const id = packId,
                      item = cardById(id)
                    if (item)
                      action({ kind: 'open', id }, () =>
                        setStack(s => [
                          ...s.slice(0, -1),
                          { kind: 'card', title: item.name, card: item, position: new PagePosition() }
                        ])
                      )
                  }}
                />
              </>
            )
          )
        }
        case 'card':
          return (
            card && (
              <>
                <Inspect card={card} />
                {card.extension && (
                  <View style={{ gap: 6, padding: 14, borderRadius: 18, backgroundColor: c.raised }}>
                    <Small>Yours extension · {live && own && !foreign && live.extension?.mobile === false ? 'Check ownership' : 'View only'}</Small>
                    {live && own && !foreign && live.extension?.mobile === false ? (
                      <RestoreOrdinal key={card.id} collection={live.collection} id={card.id} close={back} />
                    ) : (
                      <T>
                        Use the original extension to transfer this collectible. Refresh Collection to check for
                        changes.
                      </T>
                    )}
                  </View>
                )}
                {live && own && !foreign && <MediaView key={card.id} card={card} />}
                {card.market && (
                  <Row
                    title={card.market.sale ? 'Sale price' : 'Asking price'}
                    detail="GorillaPool · Mainnet"
                    amount={bsv(card.market.sats / 1e8)}
                  />
                )}
                <View style={spread}>
                  <T weight="bold" size={19}>
                    {card.set}
                  </T>
                  <T color={c.green}>
                    {[
                      card.rarity,
                      card.edition !== undefined ? '#' + card.edition : '',
                      card.rank ? '#' + card.rank : ''
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </T>
                </View>
                {sealed && !foreign ? (
                  <T>This card is in a sealed gift. Open it from Collection first.</T>
                ) : foreign ? (
                  <>
                    {switchTo(page.deck!)}
                    <T>Read only · held in {page.deck!.name}</T>
                  </>
                ) : (
                  <>
                    {account && (
                      <Button
                        label={
                          own
                            ? 'Use as deck picture'
                            : account.wants.includes(card.id)
                              ? 'Remove from wants'
                              : 'Add to wants'
                        }
                        onPress={() => action({ kind: own ? 'avatar' : 'want', id: card.id }, own ? closed : () => {})}
                      />
                    )}
                    {own && (
                      <Button
                        label="Add to folder"
                        icon={FolderPlus}
                        onPress={() => go({ kind: 'folders', title: 'Folders', card })}
                      />
                    )}
                    {options && own && <CardTools card={card} options={options} />}
                    {options && live?.network === 'main' && (card.market || (own && !card.live?.holding.sigil)) && (
                      <MarketInfo
                        key={card.id}
                        card={card}
                        options={options}
                        hidden={hidden}
                        held={active.cards}
                        open={item => show(item)}
                      />
                    )}
                    {live && own && card.live && (
                      <HoldingActions key={card.id} collection={live.collection} id={card.id} close={back} />
                    )}
                    {account && (
                      <>
                        {own ? (
                          <>
                            <Button label="Send" primary icon={Send} onPress={() => send(card)} />
                            {offer && (
                              <Button
                                label={'Accept offer · ' + bsv(offer.price)}
                                onPress={() =>
                                  confirm(
                                    { kind: 'sell', id: card.id },
                                    'Sell ' +
                                      card.name +
                                      ' for ' +
                                      bsv(quote(offer.price, card.group).proceeds) +
                                      ' after fees and royalty?'
                                  )
                                }
                              />
                            )}
                            <Button
                              label="Burn"
                              onPress={() =>
                                confirm({ kind: 'burn', id: card.id }, 'Remove ' + card.name + ' from this demo?')
                              }
                            />
                          </>
                        ) : (
                          !!price && (
                            <Button
                              label={'Buy · ' + bsv(price)}
                              primary
                              onPress={() =>
                                confirm(
                                  { kind: 'buy', id: card.id },
                                  'Buy ' +
                                    card.name +
                                    ' for ' +
                                    bsv(quote(price, card.group, account.tips).total) +
                                    ' including fees?'
                                )
                              }
                            />
                          )
                        )}
                        {account.listings[card.id] || account.offers[card.id] ? (
                          <Button
                            label={
                              'Cancel ' +
                              (own ? 'listing' : 'offer') +
                              ' · ' +
                              bsv(account.listings[card.id] ?? account.offers[card.id])
                            }
                            onPress={() => action({ kind: 'cancel', id: card.id })}
                          />
                        ) : (
                          <Button
                            label={own ? 'List for sale' : 'Make offer'}
                            onPress={() => go({ kind: 'price', title: own ? 'List for sale' : 'Make offer', card })}
                          />
                        )}
                      </>
                    )}
                  </>
                )}
                {tools && !foreign && !sealed ? (
                  <ItemInfo {...tools} card={card} />
                ) : (
                  <>
                    <Small>Traits</Small>
                    {card.traits.map(([key, value], i) => (
                      <Row key={i} title={key} detail={String(value)} />
                    ))}
                  </>
                )}
              </>
            )
          )
        case 'price':
          return (
            card && (
              <>
                <Field numeric label="Amount in BSV" value={input} onChange={edit} />
                {!!priceInput && own && Math.round(quote(priceInput, card.group).proceeds * 1e8) <= 0 && (
                  <T color={c.muted}>Price must cover fees and royalties.</T>
                )}
                <Button
                  primary
                  label={title}
                  disabled={!priceInput || (!!own && Math.round(quote(priceInput, card.group).proceeds * 1e8) <= 0)}
                  onPress={() =>
                    confirm(
                      { kind: own ? 'list' : 'offer', price: priceInput!, id: card.id },
                      title +
                        ' · ' +
                        card.name +
                        ' · ' +
                        bsv(priceInput!) +
                        (own
                          ? ' · Receive ' + bsv(quote(priceInput!, card.group).proceeds) + ' after fees if sold.'
                          : '. No funds move until accepted.')
                    )
                  }
                />
              </>
            )
          )
        case 'scan':
          return (
            <>
              <T>Try sending to another sample deck. The demo never reads a real payment code.</T>
              {decks
                .filter(d => d.id !== active.id)
                .map(d => (
                  <Row title={d.name} key={d.id} art={avatar(d)} onPress={() => send(undefined, d.id)} />
                ))}
            </>
          )
        case 'receive':
          return (
            <>
              <DemoCode deck={active} />
              <T weight="bold" size={26} style={{ textAlign: 'center' }}>
                {active.handle}
              </T>
              <T color={c.muted}>
                Sample handle only. Switch to another demo deck and send here to try receiving a payment.
              </T>
              {decks
                .filter(d => d.id !== active.id)
                .map(d => (
                  <View key={d.id}>{switchTo(d)}</View>
                ))}
            </>
          )
        case 'send':
          return (
            tools && (
              <DemoSend
                {...tools}
                decks={decks}
                card={card}
                asset={page.id}
                preselected={page.recipient}
                hidden={hidden}
                complete={receipt}
              />
            )
          )
        case 'coin':
          return (
            coin && (
              <>
                <T size={32} weight="heavy">
                  {money(coin.balance.toLocaleString('en-US', { maximumFractionDigits: 8 }) + ' ' + coin.ticker)}
                </T>
                <T>{coin.price ? unitPrice(coin.price) + ' per ' + coin.ticker : ''}</T>
                {receiveAndSend}
                {account && <AssetInfo coin={account.coins.find(c => c.id === coin.id)!} />}
                <Small>Recent activity</Small>
                {history}
              </>
            )
          )
        case 'swap':
          return tools && <DemoSwap {...tools} target={page.id} hidden={hidden} complete={receipt} />
        case 'person':
        case 'showcase':
          return tools && <Showcase {...tools} handle={page.id} />
        case 'people':
          return tools && <Community {...tools} directory />
        case 'profile':
          return tools && <Profile {...tools} />
        case 'chat':
          return (
            tools && (
              <Chat
                {...tools}
                handle={page.id!}
                markSeen={messageId => demo?.apply({ kind: 'seen', id: page.id!, messageId })}
              />
            )
          )
      }
    if (tab === 2)
      return (
        <>
          <SearchBox value={query} commit={search} label="Search collectibles, sets and decks" />
          <View style={spread}>
            <View style={{ flex: 1 }}>
              <T color={c.muted} size={13} weight="bold" numberOfLines={1}>
                {query
                  ? 'Search results'
                  : live?.loading && !active.cards.length
                    ? 'Checking…'
                    : live?.error || (live?.extension?.message && !active.cards.length)
                      ? 'Check incomplete'
                      : active.cards.length.toLocaleString() +
                        (active.cards.length === 1 ? ' collectible' : ' collectibles')}
              </T>
            </View>
            <IconButton
              icon={FolderPlus}
              label="New folder"
              onPress={() => go({ kind: 'folder', title: 'New folder' })}
            />
            <View style={[row, { gap: 3, backgroundColor: c.surface, borderRadius: 24, padding: 3 }]}>
              {[LayoutGrid, Rows3, BookOpen].map((Icon, i) => (
                <IconButton
                  key={i}
                  icon={Icon}
                  label={['Grid', 'List', 'Album'][i]}
                  selected={view === i}
                  onPress={() => setView(i)}
                />
              ))}
            </View>
          </View>
          {view !== 2 && !query && <Pills labels={['Sets', 'Folders', 'All']} value={filter} choose={setFilter} />}
          {!!live?.error && <T>{live.error}</T>}
          {live?.extension && <ExtensionStatus extension={live.extension} hasCards={!!active.cards.length} />}
          {query ? (
            collectionResults()
          ) : (
            <>
              {!!packs.length && <Packs count={packs.length} open={() => go({ kind: 'pack', title: 'Open a pack' })} />}
              {view !== 2 && account && !!active.cards.length && <Portfolio cards={active.cards} hidden={hidden} />}
              {view !== 2 && filter === 'Folders' ? (
                <>
                  {folderRows()}
                  {!Object.keys(folders).length && <T color={c.muted}>Use New folder to organize your collectibles.</T>}
                </>
              ) : active.cards.length ? (
                view === 2 ? (
                  <Album deck={active} onOpen={item => show(item)} />
                ) : filter === 'Sets' ? (
                  sets(active.cards, view === 1)
                ) : (
                  gallery(active.cards, active, view === 1)
                )
              ) : (
                <>
                  {!packs.length && !live?.error && !live?.extension?.message && <EmptyDeck loading={live?.loading} />}
                  <Button label="Receive into this deck" primary onPress={receive} />
                </>
              )}
              {options && (
                <Row
                  icon={BookOpen}
                  title="My collection"
                  detail="Showcase, favorites, duplicates and sets"
                  onPress={() => go({ kind: 'room', title: 'My collection' })}
                />
              )}
              {live && <Button label="Collectibles and deliveries" onPress={liveRoute('/collectibles')} />}
            </>
          )}
        </>
      )
    if (tab === 3)
      return (
        <>
          <View style={{ padding: 21, borderRadius: 26, gap: 12, backgroundColor: c.raised, overflow: 'hidden' }}>
            <Gradient stops={[c.accent, c.raised]} />
            <View style={spread}>
              <Small>
                {account
                  ? 'Everything in ' + active.name
                  : live && live.network !== 'main'
                    ? 'Test funds'
                    : 'Total balance'}
              </Small>
              <IconButton icon={hidden ? EyeOff : Eye} label="Toggle balance" onPress={() => hide(!hidden)} />
            </View>
            {account ? (
              <CashTotal account={account} active={active} hidden={hidden} open={() => switchTab(2)} />
            ) : (
              <T size={38} weight="heavy" adjustsFontSizeToFit numberOfLines={1}>
                {money(
                  formatted ??
                    (live &&
                    coins.length &&
                    (live.network !== 'main' ||
                      (coins[0].balance > 0 && coins[0].balance * (coins[0].price ?? 0) < 0.01))
                      ? bsv(coins[0].balance)
                      : (total ?? (coins.length ? bsv(coins[0].balance) : '—')))
                )}
              </T>
            )}
            {live && unit !== 'sats' && coins.length > 0 && !hidden && (
              <T weight="bold">{Math.round(coins[0].balance * 1e8).toLocaleString('en-US')} sats</T>
            )}
            {live && (
              <T color={c.muted} size={12}>
                {coins[0]?.price && live.priceAt
                  ? 'BSV/USD · ' +
                    usd(coins[0].price) +
                    ' · WhatsOnChain · fetched ' +
                    new Date(live.priceAt).toLocaleTimeString()
                  : 'BSV/USD unavailable'}
              </T>
            )}
            {fx && (
              <T size={12} color={c.muted}>
                {fx.value ? unit + ' · Frankfurter · ' + fx.date : 'Currency rate unavailable · showing BSV'}
              </T>
            )}
            {live?.offline && <T accessibilityRole="alert">Offline · Local wallet data may be out of date</T>}
            {live?.balanceAt && !live.balanceError && (
              <T size={12} color={c.muted}>
                Wallet read · {new Date(live.balanceAt).toLocaleTimeString()}
              </T>
            )}
            {live?.balanceError && (
              <>
                <T accessibilityRole="alert">
                  {live.balanceAt
                    ? 'Balance last read ' + new Date(live.balanceAt).toLocaleString()
                    : 'Balance unavailable'}
                  . Check your wallet before sending.
                </T>
                <Button label="Retry balance" onPress={live.retry} />
              </>
            )}
            {receiveAndSend}
          </View>
          {live?.network === 'test' && (
            <Row
              icon={Globe}
              title="Get test coins"
              detail="Open the BSV Testnet faucet"
              onPress={() => void openSite(FAUCET_URL)}
            />
          )}
          {options && (
            <>
              <View style={row}>
                <Button
                  style={{ flex: 1 }}
                  label="Portfolio"
                  onPress={() => go({ kind: 'portfolio', title: 'Portfolio' })}
                />
                <Button
                  style={{ flex: 1 }}
                  label="Saved requests"
                  onPress={() => go({ kind: 'requests', title: 'Saved requests' })}
                />
              </View>
              <Row icon={Users} title="Address book" detail="Wallet contacts" onPress={liveRoute('/wallet/contacts')} />
            </>
          )}

          <View style={spread}>
            <Small>Assets</Small>
            <Button small label="All activity" icon={History} onPress={activity} />
          </View>
          {live && <TokenRows hidden={hidden} />}
          {coins.map(a => (
            <Row
              key={a.id}
              icon={Wallet}
              title={a.name}
              amount={money(a.balance.toLocaleString('en-US', { maximumFractionDigits: 8 }) + ' ' + a.ticker)}
              detail={a.price ? unitPrice(a.price) : undefined}
              onPress={() => {
                go({ kind: 'coin', title: a.name, id: a.id })
              }}
            />
          ))}
          <Small>Recent activity</Small>
          {account && <Pills labels={['Coins', 'Cards']} value={cashFeed} choose={setCashFeed} />}
          {history}
        </>
      )
    if (tab === 4)
      return (
        <>
          <View style={{ gap: 8 }}>
            <DeckBox
              key={JSON.stringify([
                active.id,
                active.tint,
                active.pattern,
                active.photo,
                active.avatar,
                active.cards.slice(0, 5).map(c => c.id)
              ])}
              deck={active}
              onOpen={item => show(item)}
              collection={() => switchTab(2)}
              finish={finish}
              save={saveFinish}
            />
            {options && (
              <Button label="Customize deck" onPress={() => go({ kind: 'studio', title: 'Customize deck' })} />
            )}
            {decks.length > 1 && (
              <T size={13} color={c.muted} style={{ textAlign: 'center' }}>
                Tap a deck to preview it. Choose Switch to use it.
              </T>
            )}
            {decks.map(deck => (
              <DeckRow
                key={deck.id}
                deck={deck}
                selected={active.id === deck.id}
                hidden={hidden}
                change={() => {
                  if (deck.id !== active.id) change(deck.id)
                }}
                preview={() => {
                  if (deck.id !== active.id) go({ kind: 'deck', title: deck.name, deck })
                }}
              />
            ))}
          </View>
          {(account || live?.profiles) && (
            <View style={row}>
              <Button
                style={{ flex: 1 }}
                label="New deck"
                icon={Plus}
                onPress={() => go({ kind: account ? 'newDeck' : 'addDeck', title: 'New deck' })}
              />
              <Button
                style={{ flex: 1 }}
                label={demo?.returning ? 'Back to wallet' : 'Restore wallet'}
                icon={RotateCcw}
                onPress={
                  demo
                    ? () =>
                        notify({
                          title: 'Leave the demo?',
                          body: demo.returning
                            ? 'Your sample activity will be cleared when you return to your wallet.'
                            : 'Restore a real wallet in secure setup. Demo changes will be cleared.',
                          action: demo.returning ? 'Back to wallet' : 'Set up wallet',
                          done: demo.exit
                        })
                    : liveRoute('/auth/restore')
                }
              />
            </View>
          )}
          <T weight="bold" size={16}>
            {active.name}
          </T>
          {account ? (
            <>
              <Row
                title="Public showcase"
                detail="How the community sees this collection"
                icon={Eye}
                onPress={() => go({ kind: 'showcase', title: active.name })}
              />
              <Row
                title="Profile and avatar"
                icon={UserRound}
                onPress={() => go({ kind: 'profile', title: 'Profile and avatar' })}
              />
            </>
          ) : (
            <Row title="Profile and avatar" icon={UserRound} onPress={liveRoute('/profile')} />
          )}
          <Row icon={QrCode} title="Receive" detail="Code, link and key" onPress={receive} />
          <Row icon={History} title="Activity" detail="Everything this deck has done" onPress={activity} />
          {account && (
            <>
              <Row
                icon={AtSign}
                title="Your handle"
                detail={account.handle}
                onPress={() => go({ kind: 'handle', title: 'Your handle' })}
              />
              <Row
                icon={UserRound}
                title="Rename deck"
                onPress={() => go({ kind: 'editDeck', title: 'Rename deck' })}
              />
              <Row
                icon={Wallet}
                title="Offers received"
                onPress={() => go({ kind: 'bids', title: 'Offers received' })}
              />
              <Row
                icon={KeyRound}
                title="Keys and backup"
                onPress={() => go({ kind: 'backup', title: 'Keys and backup' })}
              />
              <Row icon={Repeat2} title="Blind swap" onPress={() => go({ kind: 'blind', title: 'Blind swap' })} />
              <Row icon={Eye} title="Watching" onPress={() => go({ kind: 'watching', title: 'Watching' })} />
              <Row icon={BookOpen} title="Wants" onPress={() => go({ kind: 'wants', title: 'Wants' })} />
              <Row
                icon={Wallet}
                title="My listings and offers"
                onPress={() => go({ kind: 'orders', title: 'My listings and offers' })}
              />
            </>
          )}
          {live?.profiles && (
            <>
              <Row
                icon={Eye}
                title="Watch addresses"
                onPress={() => go({ kind: 'watchlist', title: 'Watch addresses' })}
              />
              <Row icon={Plus} title="Manage decks" onPress={liveRoute('/manage-profiles')} />
              <Row icon={KeyRound} title="Backup and recovery" onPress={() => go({ kind: 'backup', title: 'Backup and recovery' })} />
            </>
          )}
        </>
      )
    if (tab === 1) return tools && <Community {...tools} />
    if (!account)
      return (
        <>
          <Row
            title="1Sat collectibles"
            detail="View your indexed items and transfers"
            onPress={liveRoute('/collectibles')}
            icon={LayoutGrid}
          />
          {live?.network === 'main' ? (
            <OneSat wants={wants} open={item => show(item)} />
          ) : (
            <>
              <T color={c.muted}>The 1Sat market is on mainnet. This deck shows only its network’s collectibles.</T>
              {active.cards.length > 0 && sets(active.cards)}
            </>
          )}
        </>
      )
    return (
      <>
        <Pills
          labels={['Catalog', 'Marketplace', 'Launchpad', 'Trades', 'Activity']}
          value={market}
          choose={v => {
            search('')
            setMarket(v)
          }}
        />
        {market === 'Trades' ? (
          <Trades {...tools!} />
        ) : market === 'Launchpad' ? (
          <>
            <Drop
              account={account}
              remaining={demo!.remaining}
              open={openBooster}
              collection={() =>
                go({ kind: 'set', id: liveDrop.collection, title: getCollection(liveDrop.collection!)!.name })
              }
              mint={() => {
                const id = 'mint-' + active.id + '-' + account.closed.length
                confirm({ kind: 'mint', id }, liveDrop.name, () => openBooster(id))
              }}
            />
            <LaunchExtras {...tools!} />
          </>
        ) : (
          <>
            {market !== 'Activity' && <SearchBox label="Search sets, cards and traits" value={query} commit={search} />}
            <Featured key={market} {...tools!} query={query} market={market} />
          </>
        )}
      </>
    )
  }
  return (
    <Palette.Provider value={c}>
      <KeyboardAvoidingView
        accessibilityElementsHidden={!!review}
        importantForAccessibility={review ? 'no-hide-descendants' : 'auto'}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, backgroundColor: c.bg, paddingTop: top }}
      >
        <StatusBar style={day ? 'dark' : 'light'} />
        <View style={{ flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
          <View
            style={[
              spread,
              {
                marginHorizontal: 16,
                paddingHorizontal: 13,
                paddingVertical: demo ? 4 : 10,
                borderRadius: 20,
                backgroundColor: c.accent
              }
            ]}
          >
            {demo ? (
              <>
                <FlaskConical size={17} color={c.green} />
                <T size={13} weight="bold" color={c.green} style={{ flex: 1 }}>
                  DEMO · Sample funds
                </T>
                <Button
                  small
                  primary
                  icon={ArrowRight}
                  label={demo.returning ? 'Back to wallet' : 'Set up wallet'}
                  onPress={demo.exit}
                />
              </>
            ) : (
              <>
                <T size={12} weight="bold" color={c.green} numberOfLines={1} style={{ flex: 1 }}>
                  {networkName(live!.network).toUpperCase() + ' · ' + active.name}
                </T>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="View decks"
                  onPress={() => switchTab(4)}
                  hitSlop={6}
                  style={row}
                >
                  <Layers size={16} color={c.green} />
                  <T weight="bold" size={13} color={c.green}>
                    Decks
                  </T>
                </Pressable>
              </>
            )}
          </View>
          <View style={[spread, { paddingHorizontal: 16, paddingVertical: 14 }]}>
            {page && <IconButton icon={ArrowLeft} label="Back" onPress={back} />}
            <View style={{ flex: 1 }}>
              {!page && demo && <Small>{tab === 4 ? 'Your' : active.name}</Small>}
              <T size={page ? 23 : 31} weight="heavy" adjustsFontSizeToFit numberOfLines={1}>
                {title}
              </T>
            </View>
            {!page && tab === 4 && (
              <IconButton
                label="About decks"
                icon={Info}
                onPress={() =>
                  notify({
                    title: 'Decks',
                    body: 'Tap a row to preview its collection. Choose Switch to make it active. Changing decks does not move funds.'
                  })
                }
              />
            )}
            {!page && (
              <>
                <IconButton
                  icon={ScanLine}
                  label="Scan"
                  onPress={() => (demo ? go({ kind: 'scan', title: 'Demo scanner' }) : scan(true))}
                />
                <View>
                  <IconButton
                    icon={Bell}
                    label="Notifications"
                    onPress={() => {
                      go({ kind: 'notifications', title: 'Notifications' })
                    }}
                  />
                  {!!unread && (
                    <T
                      size={10}
                      weight="bold"
                      color={c.bg}
                      style={{
                        position: 'absolute',
                        right: -2,
                        top: -3,
                        backgroundColor: c.green,
                        paddingHorizontal: 4,
                        borderRadius: 8
                      }}
                    >
                      {unread > 9 ? '9+' : unread}
                    </T>
                  )}
                </View>
                <View>
                  <IconButton icon={Settings} label="Settings" onPress={settings} />
                  {live?.backupDue && (
                    <View
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        right: 1,
                        top: 1,
                        width: 10,
                        height: 10,
                        borderRadius: 6,
                        backgroundColor: c.green
                      }}
                    />
                  )}
                </View>
              </>
            )}
          </View>
          {embeddedCommunity ? (
            <Position.Provider value={position}>
              <LiveCommunity hidden={hidden} />
            </Position.Provider>
          ) : (
            <ScrollView
              ref={scroll}
              keyboardDismissMode="on-drag"
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              onScroll={e => {
                const y = Math.max(0, e.nativeEvent.contentOffset.y)
                position?.scrollTo(y)
                fold(y > 120)
              }}
              scrollEventThrottle={64}
              contentContainerStyle={{ gap: 13, paddingHorizontal: 16, paddingBottom: live ? 18 : 120 + bottom }}
              refreshControl={
                live ? (
                  <RefreshControl
                    refreshing={refreshing}
                    tintColor={c.green}
                    onRefresh={() => {
                      refresh(true)
                      void live.refresh().finally(() => refresh(false))
                    }}
                  />
                ) : undefined
              }
            >
              <Position.Provider key={tab} value={position}>
                {contents()}
              </Position.Provider>
            </ScrollView>
          )}
          <View
            style={[
              row,
              {
                display:
                  keyboard ||
                  (page &&
                    ['settings', 'addDeck', 'chat', 'send', 'receive', 'scan', 'legacy', 'backup'].includes(page.kind))
                    ? 'none'
                    : 'flex',
                ...(live
                  ? { marginBottom: Math.max(10, bottom), marginTop: 6 }
                  : { position: 'absolute' as const, bottom: Math.max(10, bottom) }),
                alignSelf: 'center',
                width: compact ? 280 : '94%',
                maxWidth: 448,
                borderRadius: 26,
                padding: 6,
                gap: 4,
                backgroundColor: c.raised + 'f8',
                borderColor: c.line,
                borderWidth: 1
              }
            ]}
          >
            {titles.map((name, i) => (
              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === i }}
                accessibilityLabel={name}
                accessibilityHint={
                  i === 1 && live
                    ? live.unreadMessages + ' unread messages, ' + live.paymentRequests + ' payment requests'
                    : undefined
                }
                key={i}
                onPress={() => switchTab(i)}
                style={{
                  flex: 1,
                  gap: 4,
                  paddingVertical: 8,
                  alignItems: 'center',
                  borderRadius: 18,
                  backgroundColor: i === tab ? c.accent : 'transparent'
                }}
              >
                {i === 4 ? (
                  <Art
                    card={avatar(active)}
                    radius={14}
                    style={{ width: 24, height: 24, borderColor: c.green, borderWidth: i === tab ? 2 : 0 }}
                  />
                ) : (
                  <View style={{ height: 24, justifyContent: 'center' }}>
                    <Glyph index={i} active={i === tab} color={i === tab ? c.green : c.muted} ground={c.accent} />
                    {i === 1 && live && live.unreadMessages + live.paymentRequests > 0 && (
                      <T
                        size={10}
                        weight="bold"
                        color={c.bg}
                        style={{
                          position: 'absolute',
                          top: -6,
                          right: -12,
                          backgroundColor: c.green,
                          borderRadius: 10,
                          paddingHorizontal: 4
                        }}
                      >
                        {live.unreadMessages + live.paymentRequests > 99
                          ? '99+'
                          : live.unreadMessages + live.paymentRequests}
                      </T>
                    )}
                  </View>
                )}
                {!compact && (
                  <T
                    size={11}
                    weight="bold"
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    color={i === tab ? c.text : c.muted}
                  >
                    {name}
                  </T>
                )}
              </Pressable>
            ))}
          </View>
          {live && scanning && <ScanCode visible onClose={() => scan(false)} onOpenUrl={url => void openSite(url)} />}
        </View>
      </KeyboardAvoidingView>
      {embeddedCommunity && <MessagesOverlays />}
      {notice && (
        <Sheet visible fitContent heightPercent={0.85} onClose={() => notify(undefined)} title={notice.title}>
          <ScrollView contentContainerStyle={{ gap: 14, padding: 20, paddingBottom: bottom + 20 }}>
            {notice.body && <T>{notice.body}</T>}
            {notice.done && (
              <Button
                primary
                label={notice.action!}
                onPress={() => {
                  notify(undefined)
                  notice.done?.()
                }}
              />
            )}
            <Button label={notice.done ? 'Cancel' : 'Done'} onPress={() => notify(undefined)} />
          </ScrollView>
        </Sheet>
      )}
      {demo && review && (
        <ReviewSheet
          review={review}
          decks={decks}
          account={demo.account}
          remaining={demo.remaining}
          hidden={hidden}
          dismiss={() => setReview(undefined)}
          submit={(a, done) => {
            setReview(undefined)
            action(a, done)
          }}
        />
      )}
    </Palette.Provider>
  )
}

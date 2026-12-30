import React, { useState, useRef, useSyncExternalStore } from 'react'
import { Alert, View } from 'react-native'
import { captureRef, releaseCapture } from 'react-native-view-shot'
import { shareAsync } from 'expo-sharing'
import { Star, BookOpen, Pin, Share2, Lock, ChevronLeft, ChevronRight } from 'lucide-react-native'
import security from '@/stores/securityStore'
import { toggle, type Options } from './preferences'
import type { Card } from './model'
import { groupCards } from './model'
import { Art, Button, Row, T, Small, useColors, row, spread, IconButton, Palette, dark } from './UI'
import { Gallery, Pills } from './Browse'
import { editionKey, marketPage } from './market'

// This session lives above the router so back navigation, a deep link or a
// tab change cannot close the presentation and expose the underlying wallet.
let presentation: Card[] | undefined
const listeners = new Set<() => void>()
function present(items?: Card[]) {
  presentation = items
  listeners.forEach(l => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
export function usePresentation() {
  return useSyncExternalStore(subscribe, () => presentation)
}

export function Presentation({ items }: { items: Card[] }) {
  const [index, select] = useState(0)
  const card = items[index]
  return (
    <Palette.Provider value={dark}>
      <View
        accessibilityViewIsModal
        style={{ flex: 1, paddingTop: 70, paddingBottom: 52, paddingHorizontal: 20, gap: 20, backgroundColor: dark.bg }}
      >
        <View style={spread}>
          <Small>Yours · Showcase</Small>
          <Button
            small
            icon={Lock}
            label="Exit"
            onPress={async () => {
              if (await security.authenticate('Return to wallet')) present()
            }}
          />
        </View>
        <Art style={{ flex: 1 }} full fit="contain" card={card} />
        <View style={spread}>
          <IconButton
            label="Previous card"
            icon={ChevronLeft}
            onPress={() => select((index + items.length - 1) % items.length)}
          />
          <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
            <T numberOfLines={2} size={19} weight="bold">
              {card.name}
            </T>
            <Small>
              {index + 1} of {items.length}
            </Small>
          </View>
          <IconButton label="Next card" icon={ChevronRight} onPress={() => select((index + 1) % items.length)} />
        </View>
      </View>
    </Palette.Provider>
  )
}
export function CardTools({ options: { prefs, save }, card }: { options: Options; card: Card }) {
  const pinned = prefs.pins.includes(card.group)
  const selected = prefs.showcase.includes(card.id)
  const cover = prefs.covers[card.group] === card.id
  const album = prefs.albumCover === card.id
  return (
    <>
      <View style={row}>
        <Button
          style={{ flex: 1 }}
          small
          icon={Star}
          label={prefs.favorites.includes(card.id) ? 'Unfavorite' : 'Favorite'}
          onPress={() => save({ favorites: toggle(prefs.favorites, card.id) })}
        />
        <Button
          style={{ flex: 1 }}
          small
          icon={Pin}
          label={pinned ? 'Unpin set' : 'Pin set'}
          onPress={() => save({ pins: toggle(prefs.pins, card.group) })}
        />
      </View>
      <Button
        label={selected ? 'Remove from showcase' : 'Add to showcase'}
        disabled={!selected && prefs.showcase.length >= 9}
        onPress={() => save({ showcase: toggle(prefs.showcase, card.id) })}
      />
      <Row
        title="Album cover"
        icon={BookOpen}
        amount={album ? 'Reset' : 'Use card'}
        onPress={() => save({ albumCover: album ? undefined : card.id })}
      />
      <Row
        title="Set cover"
        icon={BookOpen}
        amount={cover ? 'Reset' : 'Use card'}
        onPress={() => save({ covers: { ...prefs.covers, [card.group]: cover ? '' : card.id } })}
      />
    </>
  )
}
function Sheet({ cards }: { cards: Card[] }) {
  const ref = useRef<View>(null)
  const [busy, wait] = useState(false)
  async function share() {
    if (!ref.current || busy) return
    wait(true)
    let uri: string | undefined
    try {
      uri = await captureRef(ref, { result: 'tmpfile', format: 'png' })
      await shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' })
    } catch {
      Alert.alert('Sharing unavailable')
    } finally {
      if (uri) releaseCapture(uri)
      wait(false)
    }
  }
  async function start() {
    if (!security.appLockEnabled)
      return Alert.alert(
        'Turn on App Lock first',
        'Enable App Lock in Security so the wallet stays protected even after a restart.'
      )
    if ((await security.checkAvailability()) !== 'ok')
      return Alert.alert('Set a passcode or enroll biometrics before handing someone your phone.')
    if (await security.authenticate('Start showcase')) present(cards)
  }
  return (
    <>
      <View
        ref={ref}
        collapsable={false}
        style={{ padding: 14, backgroundColor: '#111418', borderRadius: 18, gap: 12 }}
      >
        <T color="#86efb2" weight="heavy" size={20}>
          Yours · Showcase
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {cards.map(i => (
            <Art
              key={i.id}
              card={i}
              style={{ width: cards.length === 1 ? '100%' : cards.length <= 4 ? '48%' : '31%', aspectRatio: 1 }}
              fit="contain"
              full
            />
          ))}
        </View>
      </View>
      <Button label="Share artwork sheet" icon={Share2} disabled={busy} onPress={() => void share()} />
      <T>Hand off your phone to browse just these cards. Device authentication is required to exit.</T>
      <Button label="Start showcase" icon={Lock} primary onPress={() => void start()} />
    </>
  )
}
export function CollectionRoom({
  cards,
  options: { prefs, save },
  open,
  market,
  hidden
}: {
  cards: Card[]
  options: Options
  open: (card: Card) => void
  market: boolean
  hidden: boolean
}) {
  const c = useColors()
  const [tab, choose] = useState('Showcase')
  const selected = cards.filter(i => prefs.showcase.includes(i.id))
  const counts = new Map<string, number>()
  for (const card of cards) {
    const key = editionKey(card)
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const values =
    tab === 'Favorites'
      ? cards.filter(i => prefs.favorites.includes(i.id))
      : tab === 'Duplicates'
        ? cards.filter(i => (counts.get(editionKey(i) ?? '') ?? 0) > 1)
        : cards
  const [summary, report] = useState<string>()
  const sets = groupCards(cards)
  async function estimate() {
    report('Checking…')
    let estimate = 0,
      count = 0
    const groups = [...new Set(cards.map(v => v.collection).filter((s): s is string => !!s))]
    for (const collection of groups) {
      try {
        const ask = (await marketPage({ collection, sort: 'Lowest', limit: 1 })).cards[0]
        if (!ask?.market) continue
        const n = cards.filter(v => v.collection === collection).length
        count += n
        estimate += n * ask.market.sats
      } catch {
        continue
      }
    }
    report(
      count && Number.isSafeInteger(estimate)
        ? estimate.toLocaleString() +
            ' sats for ' +
            count +
            ' of ' +
            cards.length +
            ' cards · ' +
            new Date().toLocaleString()
        : 'No compatible asks available'
    )
  }
  return (
    <>
      <Pills labels={['Showcase', 'Favorites', 'Duplicates', 'Sets']} value={tab} choose={choose} />
      {tab === 'Showcase' ? (
        <>
          {selected.length ? (
            <Sheet cards={selected} />
          ) : (
            <T>Pick up to nine cards. The sheet includes only the selected artwork.</T>
          )}
          <Small>Selected · {selected.length} / 9</Small>
          <Gallery
            cards={cards}
            caption={i => (selected.includes(i) ? 'Selected · Tap to remove' : 'Tap to select')}
            open={i => {
              const live = selected.map(v => v.id)
              if (selected.includes(i) || live.length < 9) save({ showcase: toggle(live, i.id) })
            }}
          />
        </>
      ) : tab === 'Sets' ? (
        <>
          {market && !hidden && (
            <>
              <T size={13} color={c.muted}>
                Send public collection IDs to GorillaPool to multiply each set’s lowest indexed ask by your card count.
                This estimate is separate from your spendable balance.
              </T>
              <Button
                label="Estimate collection value"
                disabled={!cards.length || summary === 'Checking…'}
                onPress={() => void estimate()}
              />
              {summary && <T weight="bold">{summary}</T>}
            </>
          )}
          {sets.map(group => (
            <Row
              key={group[0].group}
              art={group.find(x => x.id === prefs.covers[x.group]) ?? group[0]}
              title={group[0].set}
              detail={
                group.length +
                ' cards · ' +
                new Set(group.map(i => i.edition).filter(n => n !== undefined)).size +
                ' numbered editions'
              }
              onPress={() => open(group[0])}
            />
          ))}
        </>
      ) : (
        <>
          {tab === 'Duplicates' && <T>Repeated edition numbers within the same 1Sat collection ID.</T>}
          <Gallery cards={values} open={open} />
        </>
      )}
    </>
  )
}

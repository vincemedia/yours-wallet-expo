import { usePageState } from './PageState'
import React, { useState } from 'react'
import { Alert, Pressable, Share, View, ScrollView } from 'react-native'
import { Trend } from './Trend'
import { EyeOff, Gift, Printer, Share2, Users, ChevronRight } from 'lucide-react-native'
import { captureRef } from 'react-native-view-shot'
import * as Print from 'expo-print'
import { setInventory } from './setInventory'
import { getCollectible, getCollection, traitsWithRarity, isPrinted } from '@/showcase/lib/data/collections'
import {
  collectionOffers,
  listingPrice,
  isListed,
  marketStats,
  askingPrice,
  costBasis,
  itemOffers,
  BSV_USD
} from '@/showcase/lib/data/market'
import { holdersOf } from '@/showcase/lib/data/community'
import { missingFor, wantersOf } from '@/showcase/lib/data/wants'
import { valueOfIds, spotTrail } from '@/showcase/lib/portfolio'
import { historyFor } from '@/showcase/lib/provenance'
import { seededRedemption } from '@/showcase/lib/redeem'
import { draw, type Sample } from './play'
import { SWAP_FEE_BSV } from '@/showcase/lib/data/blind'
import { quote } from '@/showcase/lib/data/fees'
import { cardById, sampleCard, type DemoAction } from './demo'
import { Art, Button, Gradient, Row, T, Small, bsv, usd, row, spread, useColors } from './UI'
import { Pills, Gallery, Field } from './Browse'
import { Album } from './Album'
import { matches, type Deck, type Card } from './model'
import type { Page } from './Shell'
export type Tools = {
  account: Sample
  active: Deck
  go: (p: Page) => void
  show: (c: Card) => void
  back: () => void
  action: (a: DemoAction, done?: () => void) => void
  confirm: (a: DemoAction, message: string, done?: () => void) => void
}
export function line(n: number) {
  return (n >= 0 ? '+' : '') + (n * 100).toFixed(1) + '%'
}
export function Portfolio({ cards, hidden }: { cards: Card[]; hidden: boolean }) {
  const c = useColors(),
    value = valueOfIds(cards.map(c => c.id)),
    [expanded, set] = useState(false)
  const money = (n: number) => (hidden ? '••••' : usd(n))
  return (
    <View style={{ gap: 10, padding: 16, backgroundColor: c.surface, borderRadius: 22 }}>
      <Pressable
        onPress={() => set(!expanded)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={spread}
      >
        <View>
          <Small>Collection value</Small>
          <T size={25} weight="heavy">
            {money(value.usd)}
          </T>
        </View>
        <T color={value.delta >= 0 ? c.green : '#ff847f'}>{hidden ? '••••' : line(value.deltaPct)}</T>
        <ChevronRight color={c.muted} size={17} style={{ transform: [{ rotate: expanded ? '90deg' : '0deg' }] }} />
      </Pressable>
      {expanded && !hidden && (
        <>
          <Trend label="Collection value history" series={spotTrail('portfolio', value.usd)} />
          <T>Cost basis · {money(value.basis * BSV_USD)}</T>
          <T>Gain or loss · {money(value.delta * BSV_USD)}</T>
          <Small>Demo estimates</Small>
        </>
      )}
    </View>
  )
}

export function Choice({
  cards,
  choose,
  value,
  label
}: {
  cards: Card[]
  choose: (id: string) => void
  value: string
  label: string
}) {
  const c = useColors(),
    [query, set] = useState('')
  const choices = cards.filter(i => matches(i, query))
  return (
    <>
      <Small>{label}</Small>
      {cards.length > 12 && <Field search label={'Find ' + label.toLowerCase()} value={query} onChange={set} />}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 9 }}
        style={{ flexGrow: 0 }}
      >
        {choices.map(i => (
          <Pressable
            key={i.id}
            accessibilityRole="button"
            accessibilityLabel={i.name}
            accessibilityState={{ selected: i.id === value }}
            onPress={() => choose(i.id)}
            style={{ width: 87, gap: 5 }}
          >
            <Art
              card={i}
              style={{ height: 92, width: 87, borderWidth: i.id === value ? 2 : 0, borderColor: c.green }}
            />
            <T size={11} weight="bold" numberOfLines={1}>
              {i.name}
            </T>
          </Pressable>
        ))}
        {!choices.length && <T color={c.muted}>No cards found</T>}
      </ScrollView>
    </>
  )
}
export function Blind({ account, active, confirm, show }: Tools) {
  const [id, pick] = useState(active.cards[0]?.id),
    [resultId, reveal] = usePageState('blindResult', '')
  const won = account.owns.includes(resultId) && cardById(resultId)
  const card = cardById(id)
  if (won)
    return (
      <>
        <Small>You drew</Small>
        <Art card={won} full fit="contain" style={{ width: '100%', aspectRatio: 1 }} />
        <T size={25} weight="heavy">
          {won.name}
        </T>
        <Button label="Inspect card" primary onPress={() => show(won)} />
        <Button
          label="Swap again"
          onPress={() => {
            pick(active.cards[0]?.id)
            reveal('')
          }}
        />
      </>
    )
  if (!card) return <T>Collect a card before joining the swap pile.</T>
  return (
    <>
      <T>Put in one collectible and draw one you don’t own from a similar price range.</T>
      <Choice label="Your card" cards={active.cards} value={id} choose={pick} />
      <View style={row}>
        <Art card={card} style={{ flex: 1, aspectRatio: 0.84 }} />
        <T size={24}>⇄</T>
        <View
          style={{
            flex: 1,
            aspectRatio: 0.84,
            borderRadius: 20,
            overflow: 'hidden',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <Gradient stops={card.colors} />
          <T size={55} color="#fff" weight="heavy">
            ?
          </T>
        </View>
      </View>
      <Row title={card.name} detail="Estimated value" amount={bsv(askingPrice(getCollectible(id)!))} />
      <Button
        primary
        label={'Blind swap · ' + bsv(SWAP_FEE_BSV)}
        onPress={() => {
          const result = draw(account, id)
          if (result)
            confirm({ kind: 'blind', id }, 'Give up ' + card.name + ' and pay ' + bsv(SWAP_FEE_BSV) + '?', () =>
              reveal(result.id)
            )
        }}
      />
    </>
  )
}
export function SetView({ account, active, show, action, confirm, go, slug }: Tools & { slug: string }) {
  const set = getCollection(slug)!,
    stats = marketStats(slug),
    c = useColors()
  const [scope, filter] = usePageState('scope', 'All'),
    [query, edit] = usePageState('setSearch', ''),
    [sort, order] = usePageState('rarity', 'Rarity'),
    [exp, choose] = usePageState('release', 'All releases')
  const [shown, extend] = usePageState('setCount', 60)
  const { size, held, items, more } = React.useMemo(
    () => setInventory(set, account.owns, shown),
    [set, account.owns, shown]
  )
  const owned = new Set(account.owns),
    expansions = set.expansions ?? []
  const [binding, bind] = usePageState('view', 'Grid')
  const pool = items
    .filter(
      i =>
        (exp === 'All releases' || expansions.find(e => e.name === exp)?.slug === i.expansion) &&
        (scope === 'All' ||
          (scope === 'Owned'
            ? owned.has(i.id)
            : scope === 'Missing'
              ? !owned.has(i.id)
              : isListed(i) && !owned.has(i.id) && !account.packs.includes(i.id))) &&
        matches(sampleCard(i), query)
    )
    .sort((a, b) =>
      sort === 'Price'
        ? listingPrice(a) - listingPrice(b)
        : sort === 'Name'
          ? a.name.localeCompare(b.name)
          : sort === 'Mint'
            ? Number(a.mintNumber ?? 0) - Number(b.mintNumber ?? 0)
            : a.rank - b.rank
    )
  const cards = pool.map(sampleCard),
    gaps = pool.filter(i => !owned.has(i.id) && !account.packs.includes(i.id) && isListed(i))
  const total =
    gaps.reduce((s, i) => s + Math.round(quote(listingPrice(i), i.collection, account.tips).total * 1e8), 0) / 1e8
  const watch = account.watching.includes(slug)
  return (
    <>
      <View style={{ borderRadius: 24, overflow: 'hidden', height: 172, justifyContent: 'flex-end', padding: 14 }}>
        <Art card={sampleCard(set.items[0])} full style={{ position: 'absolute', inset: 0 }} />
        <Gradient stops={['#00000000', '#000000da']} />
        <T weight="heavy" color="#fff" size={23}>
          {held.length} of {size.toLocaleString('en-US')} collected
        </T>
        <View style={{ height: 6, backgroundColor: '#ffffff40', borderRadius: 4, marginTop: 8 }}>
          <View
            style={{
              height: 6,
              borderRadius: 4,
              width: ((held.length / Math.max(1, size)) * 100 + '%') as `${number}%`,
              backgroundColor: '#5fe493'
            }}
          />
        </View>
      </View>
      <View style={row}>
        <Button
          small
          label={watch ? 'Watching' : 'Watch set'}
          onPress={() => action({ kind: 'watch', id: slug }, () => {})}
        />
        <Button
          small
          label={account.hidden.includes(slug) ? 'Show set' : 'Hide set'}
          icon={EyeOff}
          onPress={() => action({ kind: 'hide', id: slug })}
        />
        <Button small label="Ceiling" onPress={() => go({ kind: 'limit', title: 'Set a ceiling', id: slug })} />
      </View>
      <Pills labels={['Grid', 'Binder', 'Market', 'About']} value={binding} choose={bind} />
      {binding === 'Market' ? (
        <>
          <Row
            title="Floor price"
            detail={stats.listed + ' listed · ' + stats.holders + ' holders'}
            amount={bsv(stats.floor)}
          />
          <Small>Volume</Small>
          <Trend label="Market volume history" unit="bsv" series={stats.history} />
          <Small>Offers for any item</Small>
          {collectionOffers(slug)
            .slice(0, 5)
            .map((o, i) => (
              <Row key={o.id} title={o.from} amount={bsv(o.price)} detail={i === 0 ? 'Top offer' : o.fromHandle} />
            ))}
          {held.length > 0 && <T color={c.muted}>Open an owned card to sell into the top offer.</T>}
          <Gallery cards={gaps.map(sampleCard)} open={show} caption={i => bsv(listingPrice(getCollectible(i.id)!))} />
        </>
      ) : binding === 'About' ? (
        <>
          <T>{set.description || set.name}</T>
          <T>
            {set.category} · {set.released}
          </T>
          <Small>Top collectors</Small>
          {holdersOf(slug)
            .slice(0, 8)
            .map(h => (
              <Row
                key={h.handle}
                title={h.name}
                amount={String(h.count)}
                icon={Users}
                onPress={() => go({ kind: 'person', id: h.handle, title: h.name })}
              />
            ))}
        </>
      ) : (
        <>
          {expansions.length > 0 && (
            <Pills labels={['All releases', ...expansions.map(e => e.name)]} value={exp} choose={choose} />
          )}
          <Field label="Search cards and traits" value={query} search onChange={edit} />
          <Pills labels={['All', 'Owned', 'Missing', 'Listed']} value={scope} choose={filter} />
          <Pills labels={['Rarity', 'Price', 'Name', 'Mint']} value={sort} choose={order} />
          {!!gaps.length && scope === 'Missing' && size <= 400 && isPrinted(set) && (
            <Button
              primary
              label={'Fill ' + gaps.length + ' listed gaps · ' + bsv(total)}
              onPress={() =>
                confirm(
                  { kind: 'bundle', ids: gaps.map(i => i.id), id: slug },
                  'Buy ' + gaps.length + ' missing cards including fees for ' + bsv(total) + '?',
                  () => filter('Owned')
                )
              }
            />
          )}
          {!cards.length ? (
            <T color={c.muted}>No matching cards</T>
          ) : binding === 'Binder' ? (
            <Album owned={owned} deck={{ ...active, cards, name: set.name }} onOpen={show} />
          ) : (
            <Gallery
              cards={cards}
              open={show}
              caption={c => (owned.has(c.id) ? 'Owned · #' + c.rank : 'Missing · #' + c.rank)}
            />
          )}
          {more && scope !== 'Owned' && (
            <Button label={'Load more from ' + set.name} onPress={() => extend(Math.min(shown + 60, size))} />
          )}
        </>
      )}
    </>
  )
}
export function ItemInfo({ card, account, confirm, go, action }: Tools & { card: Card }) {
  const c = useColors(),
    item = getCollectible(card.id)!,
    owned = account.owns.includes(item.id)
  const [size, select] = useState(item.physical?.sizes[0] ?? ''),
    [tab, set] = useState('Details')
  const redeemed = account.redeemed[item.id] ?? seededRedemption(item)?.to
  const batch = collectionOffers(item.collection)[0]
  const interested = owned ? wantersOf(card.id, missingFor(new Set(account.owns))) : []
  const price = askingPrice(item)
  return (
    <>
      <Pills labels={['Details', 'Provenance', 'Offers', 'Share']} value={tab} choose={set} />
      {tab === 'Details' ? (
        <>
          <Row
            title={card.set}
            detail={'Rank #' + card.rank + ' · ' + (item.editions ?? 1) + ' editions'}
            amount={bsv(price)}
            onPress={() => go({ kind: 'set', id: card.group, title: card.set })}
          />
          {owned && <T>Cost basis · {bsv(costBasis(item))}</T>}
          {item.kind && (
            <>
              <Small>{item.kind}</Small>
              <T>{[item.issuer, item.serial, item.venue, item.validThrough].filter(Boolean).join(' · ')}</T>
              <T>Status · {redeemed ? 'Redeemed · ' + redeemed : item.status}</T>
            </>
          )}
          {item.physical && (
            <>
              <Small>{item.physical.item}</Small>
              {redeemed ? (
                <T>Claimed · {redeemed}</T>
              ) : (
                <Pills labels={item.physical.sizes} value={size} choose={select} />
              )}
            </>
          )}
          {owned && !redeemed && (item.status === 'valid' || item.physical) && (
            <Button
              label="Redeem"
              icon={Gift}
              onPress={() =>
                confirm(
                  { kind: 'redeem', id: card.id, size },
                  'Redeem this sample reward once? No shipment will be made.',
                  () => {}
                )
              }
            />
          )}
          {!owned && (
            <Button label="Set price ceiling" onPress={() => go({ kind: 'limit', title: 'Price ceiling', card })} />
          )}
          {traitsWithRarity(item).map((t, i) => (
            <Row key={i} title={t.name} detail={String(t.value)} amount={(100 * t.share).toFixed(1) + '%'} />
          ))}
        </>
      ) : tab === 'Provenance' ? (
        historyFor(item, owned).map((e, i) => (
          <Row
            key={i}
            title={e.kind}
            detail={[e.who, e.at.slice(0, 10)].filter(Boolean).join(' · ')}
            amount={e.price ? bsv(e.price) : undefined}
          />
        ))
      ) : tab === 'Offers' ? (
        <>
          {owned && batch && (
            <Button
              label={'Sell to collection bid · ' + bsv(batch.price)}
              onPress={() =>
                confirm(
                  { kind: 'sellSet', id: item.id },
                  'Sell to ' + batch.from + ' for ' + bsv(quote(batch.price, item.collection).proceeds) + ' after fees?'
                )
              }
            />
          )}
          {itemOffers(card.id).map(o => (
            <Row key={o.id} title={o.from} detail="Item offer" amount={bsv(o.price)} />
          ))}
          {!itemOffers(card.id).length && <T color={c.muted}>No item offers</T>}
          {interested.length > 0 && <Small>Who wants this</Small>}
          {interested.map(w => (
            <Row
              key={w.handle}
              title={w.name}
              detail={w.offering.length + ' matches'}
              onPress={() => go({ kind: 'person', id: w.handle, title: w.name })}
            />
          ))}
        </>
      ) : (
        <SharePrint cards={[card]} title={card.name} />
      )}
    </>
  )
}
export function SharePrint({ cards, title }: { cards: Card[]; title: string }) {
  const ref = React.useRef<View>(null)
  const [busy, wait] = useState(false)
  async function print() {
    if (!ref.current || busy) return
    wait(true)
    try {
      const data = await captureRef(ref, { result: 'base64', format: 'png' })
      await Print.printAsync({
        html: '<html><body><img width="100%" src="data:image/png;base64,' + data + '"/></body></html>'
      })
    } catch {
      Alert.alert('Print cancelled or unavailable')
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <View
        collapsable={false}
        ref={ref}
        style={{ backgroundColor: '#111418', borderRadius: 18, padding: 12, gap: 10 }}
      >
        <T color="white" weight="heavy" size={22}>
          {title}
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
          {cards.slice(0, 9).map(i => (
            <Art
              key={i.id}
              full
              card={i}
              fit="contain"
              style={{ width: cards.length === 1 ? '100%' : '31%', aspectRatio: 1 }}
            />
          ))}
        </View>
        <T color="#86efb2">Yours · Demo collection</T>
      </View>
      <Button
        label="Share details"
        icon={Share2}
        onPress={() =>
          void Share.share({
            message: ['Yours · Demo', title, ...cards.map(c => c.name + ' · ' + c.set)].join('\n')
          }).catch(() => Alert.alert('Sharing unavailable'))
        }
      />
      <Button label="Print sheet" disabled={busy} icon={Printer} onPress={() => void print()} />
    </>
  )
}

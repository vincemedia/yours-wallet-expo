import { priceMatches } from './inbox'
import { parseAmount } from './payments'
import { usePageState } from './PageState'
import React, { useState } from 'react'
import { View, Pressable, ScrollView, StyleSheet } from 'react-native'
import { Check, Plus, Repeat2, Radio } from 'lucide-react-native'
import {
  SLOTS,
  roomIn,
  priceInBsv,
  priceOf,
  DURATIONS,
  type SlotKind,
  daysLeft,
  isLive,
  promotable
} from '@/showcase/lib/data/slots'
import { marketTotals, trending, listingPrice, isListed } from '@/showcase/lib/data/market'
import { marketTape } from '@/showcase/lib/data/activity'
import { getCollectible, getCollection, categories } from '@/showcase/lib/data/collections'
import { stories } from '@/showcase/lib/data/stories'
import { teaser, pastDrops } from '@/showcase/lib/data/launchpad'
import { quote } from '@/showcase/lib/data/fees'
import { bidsOn, worthTaking, versus } from '@/showcase/lib/bids'
import { subjectOf, describe, rankOf, describeRank, exposure } from '@/showcase/lib/standing'
import { termsOf, levelling, balanceOf, canCounter } from '@/showcase/lib/trade-terms'
import { personaFor } from '@/showcase/lib/data/personas'
import { Art, Button, Gradient, Row, T, Small, bsv, usd, row, spread, useColors } from './UI'
import { Pills, Gallery, Field } from './Browse'
import { cardById, sampleCard, catalogue } from './demo'
import { type Card, matches } from './model'
import { trades } from './play'
import { type Tools, Choice, line } from './CollectionTools'

function cards(ids: string[]) {
  return ids.map(cardById).filter((c): c is Card => !!c)
}
const totals = marketTotals(),
  tape = marketTape(),
  hot = trending()
export function Featured({ account, go, show, query, market }: Tools & { market: string; query: string }) {
  const c = useColors(),
    [category, choose] = usePageState(market + 'Category', 'All'),
    [sort, order] = usePageState(market + 'Sort', 'Trending')
  const hidden = new Set(account.hidden)
  const open = (id: string) => go({ kind: 'set', id, title: getCollection(id)!.name })
  if (market === 'Activity')
    return (
      <>
        <Small>Market activity · {totals.sales.toLocaleString()} sales</Small>
        {tape
          .filter(e => !hidden.has(cardById(e.collectibleId!)!.group))
          .map(e => (
            <Row
              key={e.id}
              title={cardById(e.collectibleId!)!.name}
              art={cardById(e.collectibleId!)}
              detail={e.kind + ' · ' + e.counterparty + ' · ' + e.at.slice(0, 10)}
              amount={bsv(e.amount!)}
              onPress={() => show(cardById(e.collectibleId!)!)}
            />
          ))}
      </>
    )
  if (market === 'Marketplace') {
    const listed = catalogue.filter(
      i =>
        !hidden.has(i.group) &&
        !account.owns.includes(i.id) &&
        !account.packs.includes(i.id) &&
        isListed(getCollectible(i.id)!) &&
        matches(i, query)
    )
    if (sort === 'Price')
      listed.sort((a, b) => listingPrice(getCollectible(a.id)!) - listingPrice(getCollectible(b.id)!))
    if (sort === 'Rarity') listed.sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
    return (
      <>
        <View style={row}>
          <Button small label="Offers received" onPress={() => go({ kind: 'bids', title: 'Offers received' })} />
          <Button small label="My orders" onPress={() => go({ kind: 'orders', title: 'My orders' })} />
        </View>
        <Pills labels={['Trending', 'Price', 'Rarity']} value={sort} choose={order} />
        {listed.length ? (
          <Gallery cards={listed} open={show} caption={i => bsv(listingPrice(getCollectible(i.id)!))} />
        ) : (
          <T>No matching listings</T>
        )}
      </>
    )
  }
  const rows = hot.filter(
    ({ collection: s }) =>
      !hidden.has(s.slug) &&
      (category === 'All' || s.category === category) &&
      (!query || s.name.toLowerCase().includes(query.toLowerCase()) || s.items.some(i => matches(sampleCard(i), query)))
  )
  const rail = [
    ...account.sponsors
      .filter(s => isLive(s))
      .map(s => ({
        id: s.id,
        collection: s.collection,
        title: s.headline || getCollection(s.collection)!.name,
        kicker: 'Sponsored',
        imageIndex: 0
      })),
    ...stories
  ].filter(s => !hidden.has(s.collection))
  return (
    <>
      {!query && (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={305}
            decelerationRate="fast"
            contentContainerStyle={{ gap: 10 }}
          >
            {rail.map(s => {
              const set = getCollection(s.collection)
              if (!set) return null
              const art = sampleCard(set.items[s.imageIndex] ?? set.items[0])
              return (
                <Pressable
                  key={s.id}
                  accessibilityRole="button"
                  onPress={() => open(set.slug)}
                  style={{
                    width: 295,
                    height: 178,
                    borderRadius: 24,
                    overflow: 'hidden',
                    justifyContent: 'flex-end',
                    gap: 5,
                    padding: 16
                  }}
                >
                  <Art card={art} full style={StyleSheet.absoluteFill} />
                  <Gradient stops={['#00000000', '#00000060', '#000000ed']} />
                  <T weight="bold" size={12} color="#b4ffc3">
                    {s.kicker.toUpperCase()}
                  </T>
                  <T weight="heavy" size={21} color="white" numberOfLines={2}>
                    {s.title}
                  </T>
                </Pressable>
              )
            })}
          </ScrollView>
          <View style={spread}>
            {[
              ['Sets', totals.collections],
              ['Sales', totals.sales.toLocaleString()],
              ['Offers', totals.offers.toLocaleString()],
              ['24h', line(totals.change24h)]
            ].map(([label, n]) => (
              <View key={label} style={{ gap: 3 }}>
                <Small>{label}</Small>
                <T weight="bold" size={17}>
                  {n}
                </T>
              </View>
            ))}
          </View>
          <Row
            title="Blind swap"
            detail="Put one in, draw one out"
            icon={Repeat2}
            onPress={() => go({ kind: 'blind', title: 'Blind swap' })}
          />
          <Button
            label="Promote a set"
            small
            icon={Radio}
            onPress={() => go({ kind: 'promote', title: 'Promote a set' })}
          />
        </>
      )}
      <Pills labels={['All', ...categories]} value={category} choose={choose} />
      <Small>Trending collections</Small>
      {!rows.length && <T color={c.muted}>No matching sets</T>}
      {rows.map(({ collection: s, stats }) => (
        <Row
          key={s.slug}
          title={s.name}
          art={sampleCard(s.items[0])}
          detail={'Floor ' + bsv(stats.floor) + ' · ' + stats.listed + ' listed'}
          amount={line(stats.change24h)}
          onPress={() => open(s.slug)}
        />
      ))}
    </>
  )
}
export function LaunchExtras({ account, go, action }: Tools) {
  const c = useColors()
  return (
    <>
      <Row
        title="Launch a collection"
        detail="Choose art, price, supply and royalties"
        icon={Plus}
        onPress={() => go({ kind: 'createDrop', title: 'Launch a collection' })}
      />
      {account.launches.map(d => (
        <Row
          key={d.name}
          title={d.name}
          detail={d.supply + ' pieces · ' + d.royalty + '% royalty' + (d.allowlist ? ' · Allowlist' : '')}
          amount={bsv(d.price)}
          art={cardById(d.cover)}
        />
      ))}
      <Small>Next drop</Small>
      <T weight="heavy" size={23}>
        {teaser.title}
      </T>
      <T color={c.muted}>{teaser.subtitle}</T>
      <Button
        label={account.alerts ? 'Launch alerts on' : 'Get launch alerts'}
        icon={account.alerts ? Check : Radio}
        onPress={() => action({ kind: 'alerts', id: teaser.id }, () => {})}
      />
      <Small>Recent drops · Sold out</Small>
      {pastDrops.map(d => (
        <Row
          key={d.id}
          title={d.name}
          art={sampleCard(getCollection(d.collection!)!.items[0])}
          detail={d.supply + ' minted'}
          amount={bsv(d.price)}
          onPress={() => go({ kind: 'set', id: d.collection, title: d.name })}
        />
      ))}
    </>
  )
}
export function CreateDrop({ active, account, confirm, back }: Tools) {
  const [name, edit] = useState(''),
    [description, describe] = useState(''),
    [supply, set] = useState('500'),
    [price, ask] = useState('0.05'),
    [royalty, charge] = useState('3'),
    [allowlist, allow] = useState(true)
  const pool = active.cards.length ? active.cards : catalogue.slice(0, 20)
  const [cover, pick] = useState(pool[0].id)
  const drop = {
    name: name.trim(),
    description,
    supply: parseAmount(supply, 0) ?? 0,
    price: parseAmount(price, 8) ?? 0,
    royalty: Number(royalty.replace(',', '.')),
    allowlist,
    cover
  }
  return (
    <>
      <Choice label="Cover" cards={pool} value={cover} choose={pick} />
      <Field label="Name" value={name} onChange={edit} />
      <Field label="Description" value={description} onChange={describe} />
      <Small>Supply</Small>
      <Field label="Supply" value={supply} onChange={set} numeric />
      <Small>Mint price in BSV</Small>
      <Field label="Mint price" value={price} onChange={ask} numeric />
      <Small>Royalties to {account.handle}</Small>
      <Field label="Royalty percent" value={royalty} onChange={charge} numeric />
      <Row title="Allowlist" amount={allowlist ? 'On' : 'Off'} onPress={() => allow(!allowlist)} />
      <Row title="If it sells out" amount={bsv(drop.supply * drop.price)} />
      <Button
        primary
        label="Launch in demo"
        disabled={
          !drop.name ||
          !drop.description.trim() ||
          !(drop.price > 0 && drop.supply > 0 && drop.supply <= 1000000 && drop.royalty >= 0 && drop.royalty <= 100)
        }
        onPress={() => confirm({ kind: 'launch', id: name, drop }, 'Launch ' + name + ' for this session?', back)}
      />
    </>
  )
}
export function Promote({ active, account, confirm, back }: Tools) {
  const sets = promotable(new Set(active.cards.map(c => c.group)))
  const covers = sets.map(s => ({ ...sampleCard(s.items[0]), name: s.name }))
  const [id, pick] = useState(covers[0]?.id),
    [slot, place] = useState<SlotKind>('featured'),
    [days, period] = useState(1),
    [headline, edit] = useState('')
  const fee = priceOf(slot, days),
    spec = SLOTS[slot],
    room = roomIn(slot, account.sponsors)
  const selected = covers.find(i => i.id === id)
  if (!selected) return <T>Own a collectible from the set you want to promote first.</T>
  return (
    <>
      <Choice cards={covers} value={id} choose={pick} label="Your sets" />
      <Pills
        labels={['Featured card', 'Story']}
        value={spec.name}
        choose={v => place(v === 'Story' ? 'story' : 'featured')}
      />
      <T>{spec.blurb}</T>
      <Small>{room} available</Small>
      {slot === 'story' && <Field value={headline} onChange={edit} label="Story headline" />}
      <Pills
        labels={DURATIONS.map(d => d.label)}
        value={DURATIONS.find(d => d.days === days)!.label}
        choose={v => period(DURATIONS.find(d => d.label === v)!.days)}
      />
      <Button
        primary
        label={'Book for ' + usd(fee)}
        disabled={!room || (slot === 'story' && !headline.trim())}
        onPress={() =>
          confirm(
            { kind: 'sponsor', id: selected.group, slot, days, headline: slot === 'story' ? headline.trim() : '' },
            'Promote ' + selected.set + ' for ' + bsv(priceInBsv(fee)) + '?',
            back
          )
        }
      />
      {account.sponsors.map(s => (
        <Row
          key={s.id}
          title={getCollection(s.collection)!.name}
          detail={SLOTS[s.kind].name}
          amount={daysLeft(s) + ' days left'}
        />
      ))}
    </>
  )
}
export function Bids({ account, show, action, confirm }: Tools) {
  const all = bidsOn(account.owns).filter(b => !account.closed.includes('bid:' + b.item.id))
  const [filter, choose] = useState('All'),
    [picked, pick] = useState<string[]>([])
  const bids = filter === 'All' ? all : worthTaking(all)
  const selected = bids.filter(b => picked.includes(b.item.id))
  const proceeds =
    selected.reduce((sum, b) => sum + Math.round(1e8 * quote(b.offer.price, b.item.collection).proceeds), 0) / 1e8
  return (
    <>
      <Pills labels={['All', 'Worth taking']} value={filter} choose={choose} />
      <View style={row}>
        <Button small label="Select all" onPress={() => pick(bids.map(b => b.item.id))} />
        <Button small label="Clear" onPress={() => pick([])} />
      </View>
      <Button
        primary
        label={'Sell ' + selected.length + ' · ' + bsv(proceeds)}
        disabled={!selected.length}
        onPress={() =>
          confirm(
            { kind: 'sellBids', id: account.id, ids: selected.map(b => b.item.id) },
            'Receive ' + bsv(proceeds) + ' after fees and royalties?'
          )
        }
      />
      {!bids.length && <T>No offers in this view</T>}
      {bids.map(b => {
        const id = b.item.id,
          checked = picked.includes(id)
        return (
          <View key={id} style={{ gap: 6 }}>
            <Row
              art={sampleCard(b.item)}
              title={b.item.name}
              detail={b.offer.from + ' · ' + versus(b).text}
              amount={bsv(b.offer.price)}
              onPress={() => show(sampleCard(b.item))}
            />
            <View style={row}>
              <Button
                small
                label={checked ? 'Selected' : 'Select'}
                primary={checked}
                onPress={() => pick(checked ? picked.filter(i => i !== id) : [...picked, id])}
              />
              <Button small label="Decline" onPress={() => action({ kind: 'dismissBid', id }, () => {})} />
            </View>
          </View>
        )
      })}
    </>
  )
}
export function Limits({ account, show, action }: Tools) {
  const [shown, more] = usePageState('matches', 20)
  const own = new Set([...account.owns, ...account.packs]),
    hits = priceMatches(account)
  return (
    <>
      {account.limits.map(l => {
        const rank = rankOf(l)
        return (
          <View key={l.id} style={{ gap: 6 }}>
            <Row title={subjectOf(l).name} detail={describe(l, own)} amount={bsv(l.ceiling)} />
            {rank && l.bid && <T>{describeRank(rank, l.ceiling)}</T>}
            <T>Maximum exposure · {bsv(exposure(l, own))}</T>
            <Button small label="Remove ceiling" onPress={() => action({ kind: 'removeLimit', id: l.id }, () => {})} />
          </View>
        )
      })}
      {hits.length > 0 && <Small>Under your ceiling</Small>}
      {hits.slice(0, shown).map(h => (
        <Row
          key={h.standing.id + h.item.id}
          title={h.item.name}
          amount={bsv(h.price)}
          art={sampleCard(h.item)}
          onPress={() => show(sampleCard(h.item))}
        />
      ))}
      {hits.length > shown && <Button label="More matches" onPress={() => more(shown + 20)} />}
      <Small>Wanted cards</Small>
      <Gallery cards={cards(account.wants)} open={show} />
    </>
  )
}

export function Trades({ account, go, show, confirm, action }: Tools) {
  const c = useColors()
  return (
    <>
      <Row title="Propose a trade" icon={Repeat2} onPress={() => go({ kind: 'people', title: 'Find a collector' })} />
      {trades(account).map(t => {
        const chain = account.rounds[t.id] ?? [],
          terms = termsOf(t, chain),
          closed = account.closed.includes(t.id)
        const delta = balanceOf(terms)
        const stale =
          terms.yours.some(id => !account.owns.includes(id)) ||
          terms.theirs.some(id => account.owns.includes(id) || account.packs.includes(id))
        const tooExpensive = -terms.sweetener > account.coins.find(c => c.id === 'bsv')!.balance
        return (
          <View key={t.id} style={{ backgroundColor: c.surface, borderRadius: 22, padding: 15, gap: 12 }}>
            <Small>{closed ? 'Closed' : t.state}</Small>
            <Row
              title={t.counterparty}
              detail={t.note}
              onPress={() => go({ kind: 'person', id: t.counterpartyHandle, title: t.counterparty })}
            />
            <Small>You give</Small>
            <Gallery cards={cards(terms.yours)} open={show} list />
            <Small>You get</Small>
            <Gallery cards={cards(terms.theirs)} open={show} list />
            <T>
              {terms.sweetener < 0 ? 'You add' : 'They add'} {bsv(Math.abs(terms.sweetener))}
            </T>
            <T color={c.muted}>Difference · {bsv(delta)}</T>
            {chain.map(m => (
              <T key={m.id}>
                {m.by === 'you' ? 'You' : t.counterparty} · {bsv(m.sweetener)} {m.note}
              </T>
            ))}
            {!closed && stale && <T color={c.muted}>The cards available for this trade have changed.</T>}
            {!closed && !stale && tooExpensive && <T color={c.muted}>Insufficient BSV balance.</T>}
            {!closed && (
              <View style={[row, { flexWrap: 'wrap' }]}>
                {t.state === 'incoming' && !stale && (
                  <>
                    <Button
                      small
                      primary
                      label="Accept"
                      disabled={tooExpensive}
                      onPress={() =>
                        confirm({ kind: 'accept', id: t.id }, 'Accept this trade with ' + t.counterparty + '?')
                      }
                    />
                    {canCounter(chain) && (
                      <Button
                        small
                        label="Counter"
                        onPress={() => go({ kind: 'counter', id: t.id, title: 'Counter offer' })}
                      />
                    )}
                  </>
                )}
                <Button
                  small
                  label={t.state === 'incoming' ? 'Decline' : 'Withdraw'}
                  onPress={() => action({ kind: 'decline', id: t.id })}
                />
              </View>
            )}
          </View>
        )
      })}
    </>
  )
}
export function Negotiate({
  account,
  active,
  confirm,
  back,
  handle,
  counter
}: Tools & { handle: string; counter: boolean }) {
  const t = counter ? trades(account).find(x => x.id === handle) : undefined
  const person = personaFor(t?.counterpartyHandle ?? handle)
  const pool = cards(person?.owns ?? []).filter(i => !account.owns.includes(i.id) && !account.packs.includes(i.id))
  const [mine, offer] = useState(active.cards[0]?.id),
    [theirs, want] = useState(pool[0]?.id),
    [extra, change] = useState('0'),
    [who, pay] = useState('They add'),
    [note, edit] = useState('')
  const terms = t ? termsOf(t, account.rounds[t.id]) : { yours: [mine], theirs: [theirs], sweetener: 0 }
  const parsed = /^(?:0+(?:[.,]0*)?|[.,]0+)?$/.test(extra.trim()) ? 0 : parseAmount(extra, 8)
  const sweetener = (parsed ?? 0) * (who === 'They add' ? 1 : -1)
  const available = account.coins.find(c => c.id === 'bsv')!.balance
  const adjustment =
    sweetener < 0
      ? 'You pay ' + bsv(-sweetener) + '.'
      : sweetener > 0
        ? 'You receive ' + bsv(sweetener) + '.'
        : 'No extra BSV.'
  if (!t && (!person || !mine || !theirs)) return <T>Both sides need a different collectible available to trade.</T>
  const balance = levelling(terms)
  return (
    <>
      <Small>{t?.counterparty ?? person?.name}</Small>
      {t ? (
        <>
          <Small>You give</Small>
          <T>
            {cards(terms.yours)
              .map(i => i.name)
              .join(', ')}
          </T>
          <Small>You receive</Small>
          <T>
            {cards(terms.theirs)
              .map(i => i.name)
              .join(', ')}
          </T>
        </>
      ) : (
        <>
          <Choice label="You give" cards={active.cards} value={mine} choose={offer} />
          <Choice label="You receive" cards={pool} value={theirs} choose={want} />
        </>
      )}
      <Pills labels={['They add', 'You add']} value={who} choose={pay} />
      <Field label="Extra BSV" value={extra} numeric onChange={change} />
      {parsed === undefined && <T>Enter an amount with at most eight decimals.</T>}
      {-sweetener > available && <T>Insufficient BSV balance.</T>}
      <Button
        label="Balance the trade"
        onPress={() => {
          pay(balance < 0 ? 'You add' : 'They add')
          change(String(Math.abs(balance)))
        }}
      />
      <Field label="Note" value={note} onChange={edit} />
      <Button
        primary
        disabled={parsed === undefined || -sweetener > available}
        label={t ? 'Send counter' : 'Send proposal'}
        onPress={() => {
          const id = 'trade-' + Date.now()
          if (t)
            confirm(
              { kind: 'counter', id: t.id, sweetener, note },
              'A matched counter settles immediately. ' + adjustment + ' Continue?',
              back
            )
          else
            confirm(
              {
                kind: 'proposal',
                id,
                trade: {
                  id,
                  yours: [mine],
                  theirs: [theirs],
                  sweetener,
                  state: 'outgoing',
                  note,
                  counterparty: person!.name,
                  counterpartyHandle: handle,
                  at: new Date().toISOString()
                }
              },
              adjustment + ' Send this sample trade to ' + person!.name + '?',
              back
            )
        }}
      />
    </>
  )
}

import React, { useEffect, useState } from 'react'
import { Keyboard, ActivityIndicator, View } from 'react-native'
import { Search, Bell, Layers } from 'lucide-react-native'
import { marketPage, marketApi, readIndex, completion, editionKey } from './market'
import { metadata, type Card } from './model'
import type { Options } from './preferences'
import { usePageState } from './PageState'
import { Button, Small, Row, T, useColors, row } from './UI'
import { Gallery, Pills, Field } from './Browse'

const sats = (n: number) => n.toLocaleString('en-US') + ' sats'
const caption = (c: Card) => sats(c.market!.sats)
const number = (s: string) => (/^\d{1,15}$/.test(s) && Number(s) > 0 ? Number(s) : undefined)
type Open = { open: (card: Card) => void }

export function OneSat({ open, wants }: { wants: () => void } & Open) {
  const c = useColors()
  const [tab, choose] = usePageState('feed', 'Listings')
  const [term, search] = usePageState('search', '')
  const [sort, order] = usePageState('sort', 'Recent')
  const [type, category] = usePageState('media', 'All')
  const [max, setMax] = usePageState('max', '')
  const [query, apply] = usePageState('query', '')
  const [ceiling, cap] = usePageState('cap', '')
  const [collection, filter] = usePageState('collection', '')
  const [offset, page] = usePageState('offset', 0)
  const [retry, reload] = useState(0)
  const [items, set] = useState<{ key: string; cards: Card[]; count: number } | null>()
  const key = JSON.stringify([tab, query, sort, ceiling, offset, collection, retry])
  useEffect(() => {
    const cancel = new AbortController()
    void marketPage(
      { sales: tab === 'Sales', text: query, sort, ceiling: number(ceiling), offset, collection },
      cancel.signal
    )
      .then(result => {
        if (!cancel.signal.aborted) set({ key, ...result })
      })
      .catch(() => {
        if (!cancel.signal.aborted) set(null)
      })
    return () => cancel.abort()
  }, [tab, query, sort, ceiling, offset, collection, retry, key])
  const cards = items?.key === key ? items.cards : []
  const filtered = cards.filter(i => type === 'All' || i.market?.media === type.toLowerCase())
  const groups = [...new Set(cards.map(i => i.collection).filter((s): s is string => !!s))]
  return (
    <>
      <View style={row}>
        <View style={{ flex: 1 }}>
          <Pills
            labels={['Listings', 'Sales']}
            value={tab}
            choose={v => {
              choose(v)
              page(0)
            }}
          />
        </View>
        <Button small icon={Bell} label="Wants" onPress={wants} />
      </View>
      <Field label="Search 1Sat by name" value={term} onChange={search} search />
      <View style={row}>
        <View style={{ flex: 1 }}>
          <Field label="Max sats" numeric value={max} onChange={setMax} />
        </View>
        <Button
          label="Search"
          icon={Search}
          primary
          disabled={!!max && !number(max)}
          onPress={() => {
            Keyboard.dismiss()
            apply(term)
            cap(max)
            page(0)
            reload(retry + 1)
          }}
        />
      </View>
      <Pills
        labels={['Recent', 'Lowest', 'Highest']}
        value={sort}
        choose={v => {
          order(v)
          page(0)
        }}
      />
      <Pills labels={['All', 'Image', 'Video', 'Audio', 'Model', 'Text']} value={type} choose={category} />
      <Small>GorillaPool · Mainnet · Page {offset / 30 + 1}</Small>
      <T size={13} color={c.muted}>
        Read only · Media filters apply to this page. Search sends your terms to GorillaPool.
      </T>
      {!!collection && (
        <Button
          label={'Clear collection · ' + collection.slice(0, 10)}
          onPress={() => {
            filter('')
            page(0)
          }}
        />
      )}
      {items === null ? (
        <T>Market data unavailable</T>
      ) : items?.key !== key ? (
        <ActivityIndicator color={c.green} />
      ) : (
        <>
          {!collection && !!groups.length && (
            <Pills
              value=""
              labels={groups.map(g => g.slice(0, 12) + '…')}
              choose={v => {
                filter(groups.find(g => g.startsWith(v.slice(0, -1)))!)
                page(0)
              }}
            />
          )}
          {!!groups.length && !collection && (
            <T size={12} color={c.muted}>
              Tap a collection ID to explore its editions.
            </T>
          )}
          {filtered.length ? (
            <Gallery cards={filtered} open={open} caption={caption} />
          ) : (
            <T>No matches on this page.</T>
          )}
          <View style={row}>
            <Button label="Previous" small disabled={!offset} onPress={() => page(Math.max(0, offset - 30))} />
            <Button label="Next page" small disabled={items.count < 30} onPress={() => page(offset + 30)} />
          </View>
        </>
      )}
      <Button label="Refresh market" onPress={() => reload(retry + 1)} />
    </>
  )
}

export function WantButton({ options, id, name }: { options: Options; id: string; name: string }) {
  const { prefs, save } = options
  const prior = prefs.wants.find(w => w.key === id)
  const [input, edit] = useState(prior?.limit?.toString() ?? '')
  return (
    <>
      <Small>{prior ? 'Watching · ' + (prior.limit ? sats(prior.limit) : 'Any price') : 'Want this edition?'}</Small>
      <Field numeric label="Price alert in sats · optional" value={input} onChange={edit} />
      <Button
        label={prior ? 'Update price alert' : 'Add to Wants'}
        disabled={!!input && !number(input)}
        onPress={() =>
          save({ wants: [{ key: id, name, limit: number(input) }, ...prefs.wants.filter(w => w !== prior)] })
        }
      />
      {prior && (
        <Button label="Remove from Wants" onPress={() => save({ wants: prefs.wants.filter(w => w !== prior) })} />
      )}
    </>
  )
}
export function MarketInfo({
  card,
  hidden,
  held,
  options,
  open
}: { hidden: boolean; card: Card; held: Card[]; options: Options } & Open) {
  const c = useColors()
  const id = card.collection
  const [active, load] = useState(!!card.market)
  const [retry, reload] = useState(0)
  const [error, warn] = useState(false)
  const [history, setHistory] = useState<{ id: string; owner: string; height?: number; sale?: number }[]>()
  const [data, set] = useState<{
    name: string
    signature?: string
    supply?: number
    release?: string
    listings: Card[]
    sales: Card[]
    more: boolean
  }>()
  const [tab, choose] = useState('Missing')
  const [offset, page] = useState(0)
  const [wanted, pick] = useState<number>()
  const [edition, enter] = useState('')
  useEffect(() => {
    if (!active) return
    const abort = new AbortController()
    const signal = abort.signal
    const get = (path: string) => readIndex(marketApi.replace('/market', '') + path, signal)
    async function transfers() {
      const ref = card.id.replace('.', '_')
      const record = card.market ? undefined : await get('/inscriptions/' + ref)
      const origin = card.market?.origin ?? (record?.outpoint === ref ? record.origin?.outpoint : undefined)
      if (typeof origin !== 'string' || !/^([a-f0-9]{64})_\d+$/i.test(origin)) throw Error()
      const rows = await get('/inscriptions/' + origin + '/history?limit=100')
      if (!Array.isArray(rows)) throw Error()
      const results = rows
        .filter(v => v?.origin?.outpoint === origin && typeof v.outpoint === 'string' && typeof v.owner === 'string')
        .map(v => ({
          id: v.outpoint,
          owner: v.owner.slice(0, 60),
          height: Number.isSafeInteger(v.height) ? v.height : undefined,
          sale: v.data?.list?.sale === true && Number.isSafeInteger(v.data.list.price) ? v.data.list.price : undefined
        }))
      if (!signal.aborted) setHistory(results.reverse())
    }
    async function collection() {
      if (!id) return
      const [info, asks, sales] = await Promise.all([
        get('/inscriptions/' + id),
        marketPage({ collection: id, limit: 100, sort: 'Lowest' }, signal),
        marketPage({ collection: id, sales: true, limit: 30 }, signal)
      ])
      const origin = info?.origin
      const map = origin?.data?.map
      if (info?.outpoint !== id || origin?.outpoint !== id || map?.subType !== 'collection') throw Error()
      const sigma = Array.isArray(origin.data.sigma)
        ? origin.data.sigma.find(
            (s: { valid?: boolean; address?: string }) => s?.valid === true && typeof s.address === 'string'
          )
        : undefined
      const meta = metadata(map)
      if (!signal.aborted)
        set({
          name: typeof map.name === 'string' ? map.name.slice(0, 100) : card.set,
          signature: sigma?.address,
          supply: meta.supply,
          release: meta.release,
          listings: asks.cards,
          sales: sales.cards,
          more: asks.count >= 100
        })
    }
    for (const task of [collection(), transfers()])
      void task.catch(() => {
        if (!signal.aborted) warn(true)
      })
    return () => abort.abort()
  }, [active, id, card.id, card.market, card.set, retry])
  const key = editionKey(card)
  const plan = id && data ? completion(held, data.listings, id, data.supply) : undefined
  const floor = data?.listings.length ? Math.min(...data.listings.map(v => v.market!.sats)) : undefined
  const amount = number(edition)
  const supply = data?.supply
  const missing: number[] = []
  if (supply && plan)
    for (let i = offset + 1; i <= Math.min(offset + 50, supply); i++) if (!plan.owned.has(i)) missing.push(i)
  return (
    <>
      {card.market && key && <WantButton options={options} id={key} name={card.name} />}
      {!active ? (
        <>
          <T color={c.muted}>Looking up history shares this public outpoint and collection ID with GorillaPool.</T>
          <Button label="Look up history and prices" onPress={() => load(true)} />
        </>
      ) : (
        <>
          {error && (
            <Button
              label="Some data unavailable · Retry"
              onPress={() => {
                warn(false)
                reload(retry + 1)
              }}
            />
          )}
          {!error && !history && <ActivityIndicator color={c.green} />}
          {data && plan && id && (
            <>
              <Row
                icon={Layers}
                title={data.name}
                detail={data.release || '1Sat collection'}
                amount={supply ? supply + (supply === 1 ? ' edition' : ' editions') : undefined}
              />
              <T selectable size={12}>
                {id}
              </T>
              <T size={13} color={c.muted}>
                {data.signature
                  ? 'GorillaPool reports a valid collection signature by ' + data.signature
                  : 'No verified collection signature'}{' '}
                · The item’s claimed membership is unverified.
              </T>
              {supply && (
                <T size={22} weight="heavy">
                  {plan.owned.size} / {supply} · {Math.floor((100 * plan.owned.size) / supply)}% complete
                </T>
              )}
              {!!plan.duplicates.size && <T>Repeated editions · {[...plan.duplicates].join(', ')}</T>}
              {floor !== undefined && (
                <Row
                  title="Lowest indexed ask"
                  amount={sats(floor)}
                  detail={
                    !hidden && plan.owned.size && Number.isSafeInteger(floor * plan.owned.size)
                      ? 'Held editions at ask · ' + sats(floor * plan.owned.size)
                      : undefined
                  }
                />
              )}
              <T size={12} color={c.muted}>
                GorillaPool · {data.more ? 'First 100 asks' : 'Indexed asks'} and up to 30 recent sales. Asking prices
                exclude fees and may change. Estimates are separate from cash.
              </T>
              <Pills labels={['Missing', 'Listings', 'Sales']} value={tab} choose={choose} />
              {tab === 'Missing' ? (
                <>
                  <Button
                    label={
                      options.prefs.wants.some(w => w.key === id + ':floor')
                        ? 'Stop watching floor'
                        : 'Watch floor in Wants'
                    }
                    onPress={() => {
                      const key = id + ':floor',
                        others = options.prefs.wants.filter(w => w.key !== key)
                      options.save({
                        wants:
                          others.length === options.prefs.wants.length
                            ? [{ key, name: data.name + ' · Floor' }, ...others]
                            : others
                      })
                    }}
                  />
                  <Small>Complete my collection</Small>
                  <T>
                    {plan.cards.length} missing {plan.cards.length === 1 ? 'edition' : 'editions'} listed
                    {plan.cost !== undefined && plan.cards.length ? ' · ' + sats(plan.cost) + ' combined' : ''}
                  </T>
                  {supply && (
                    <>
                      <T>
                        Missing from #{offset + 1}–{Math.min(supply, offset + 50)} · Tap an edition to watch
                      </T>
                      {missing.length ? (
                        <Pills
                          labels={missing.map(n => '#' + n)}
                          value={'#' + wanted}
                          choose={v => pick(Number(v.slice(1)))}
                        />
                      ) : (
                        <T>All editions in this range collected.</T>
                      )}
                      <View style={row}>
                        <Button small label="Earlier" disabled={!offset} onPress={() => page(offset - 50)} />
                        <Button
                          small
                          label="Later"
                          disabled={offset + 50 >= supply}
                          onPress={() => page(offset + 50)}
                        />
                      </View>
                    </>
                  )}
                  <View style={row}>
                    <View style={{ flex: 1 }}>
                      <Field label="Edition number" value={edition} numeric onChange={enter} />
                    </View>
                    <Button
                      label="Find"
                      small
                      disabled={!amount || (!!supply && amount > supply) || plan.owned.has(amount)}
                      onPress={() => pick(amount)}
                    />
                  </View>
                  {!!wanted && (
                    <>
                      <T>
                        {data.name} #{wanted}
                      </T>
                      <WantButton
                        key={wanted}
                        options={options}
                        id={id + ':' + wanted}
                        name={data.name + ' #' + wanted}
                      />
                    </>
                  )}
                  <Gallery cards={plan.cards} open={open} caption={caption} />
                </>
              ) : (
                <Gallery
                  cards={tab === 'Sales' ? data.sales : data.listings}
                  open={open}
                  caption={v => caption(v) + (v.market!.height ? ' · Block ' + v.market!.height : ' · Pending')}
                />
              )}
            </>
          )}
          {!!history && (
            <>
              <Small>Ownership history · GorillaPool</Small>
              {history.length ? (
                history
                  .slice(0, 30)
                  .map((v, i) => (
                    <Row
                      key={v.id + i}
                      title={v.owner}
                      detail={v.height ? 'Block ' + v.height : 'Unconfirmed'}
                      amount={v.sale ? 'Sold · ' + sats(v.sale) : undefined}
                    />
                  ))
              ) : (
                <T>No transfers indexed yet.</T>
              )}
            </>
          )}
        </>
      )}
    </>
  )
}

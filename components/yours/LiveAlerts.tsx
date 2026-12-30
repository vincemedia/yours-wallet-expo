import React, { useEffect, useState } from 'react'
import { AppState, View } from 'react-native'
import { Bell, Check, Gift } from 'lucide-react-native'
import type { Card, Activity } from './model'
import { editionKey, marketApi, marketPage, parseMarket, readIndex } from './market'
import { toggle, type Options, type Want } from './preferences'
import { Button, Small, T, Row, useColors } from './UI'
import { WantButton } from './OneSat'

type Notice = { id: string; group: string; title: string; detail: string; gift?: string; card?: Card; event?: string }
type Result = { key: string; card?: Card; error?: boolean }
async function scan(wants: Want[], signal: AbortSignal) {
  const groups = [...new Set(wants.map(w => w.key.split(':')[0]))]
  const results: Result[] = []
  async function worker() {
    while (groups.length && !signal.aborted) {
      const id = groups.shift()!
      const targets = wants.filter(w => w.key.split(':')[0] === id)
      try {
        if (!/^[a-f0-9]{64}_\d{1,10}$/i.test(id)) throw Error()
        const collection = targets.some(w => w.key.includes(':'))
        const asks = collection
          ? (await marketPage({ collection: id, limit: 100, sort: 'Lowest' }, signal)).cards
          : parseMarket([await readIndex(marketApi.replace('/market', '/inscriptions/') + id + '/latest', signal)])
        for (const w of targets) {
          const card = asks.find(a =>
            w.key === id + ':floor' ? a.collection === id : w.key === a.market?.origin || editionKey(a) === w.key
          )
          results.push({ key: w.key, card })
        }
      } catch {
        for (const w of targets) results.push({ key: w.key, error: true })
      }
    }
  }
  await Promise.all([worker(), worker()])
  return results
}
export function useAlerts(
  options: Options | undefined,
  events: Activity[],
  cards: Card[],
  gifts?: Card[],
  hidden?: boolean
) {
  const prefs = options?.prefs
  const wants = prefs?.wants
  const [checked, put] = useState<{ wants: Want[]; items: Result[]; at: number }>()
  const [version, tick] = useState(0)
  useEffect(() => {
    if (!wants?.length) return
    const abort = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    async function check() {
      if (AppState.currentState === 'active') {
        const items = await scan(wants!, abort.signal)
        if (abort.signal.aborted) return
        put({ wants: wants!, items, at: Date.now() })
      }
      timer = setTimeout(check, 180000)
    }
    void check()
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
  }, [wants, version])
  const result = checked?.wants === wants ? checked : undefined
  const notices: Notice[] = []
  if (prefs) {
    for (const g of gifts ?? [])
      notices.push({
        id: 'gift:' + g.id,
        title: 'You received a gift',
        detail: 'Tear the wrapper',
        gift: g.id,
        group: 'Gifts'
      })
    for (const w of prefs.wants) {
      const card = result?.items.find(i => i.key === w.key)?.card
      if (card?.market && (!w.limit || card.market.sats <= w.limit))
        notices.push({
          id: 'ask:' + card.id + ':' + w.key,
          group: w.key.endsWith(':floor') ? 'Market' : 'Wants',
          title: w.limit ? 'Price target reached' : 'Listing found',
          detail: w.name + (hidden ? '' : ' · ' + card.market.sats + ' sats'),
          card
        })
    }
    for (const e of events.slice(0, 50))
      if (e.sats && ['completed', 'unproven', 'sending', 'failed'].includes(e.detail ?? ''))
        notices.push({
          id: 'pay:' + e.id + ':' + e.detail,
          group: 'Payments',
          event: e.id,
          title: e.detail === 'failed' ? 'Payment failed' : e.sats > 0 ? 'Payment received' : 'Payment sent',
          detail: [hidden ? '' : Math.abs(e.sats) + ' sats', e.detail, e.at && new Date(e.at).toLocaleDateString()]
            .filter(Boolean)
            .join(' · ')
        })
    for (const card of cards.filter(c => c.live?.holding.tags.includes('received')).slice(0, 50))
      notices.push({
        id: 'card:' + card.id,
        group: 'Collectibles',
        title: 'Collectible received',
        detail: card.name,
        card
      })
  }
  const visible = notices.filter(n => !prefs?.muted.includes(n.group))
  return {
    visible,
    unread: visible.filter(n => !prefs?.read.includes(n.id)).length,
    result,
    refresh: () => {
      put(undefined)
      tick(v => v + 1)
    }
  }
}
type Alerts = ReturnType<typeof useAlerts>
export function AlertsView({
  options,
  alerts,
  open,
  wants
}: {
  options: Options
  alerts: Alerts
  open: (notice: Notice) => void
  wants?: () => void
}) {
  const c = useColors()
  const { prefs, save } = options
  function mark(ids: string[]) {
    save({ read: [...new Set([...ids, ...prefs.read])].slice(0, 500) })
  }
  return (
    <>
      <Small>In this deck · In app only</Small>
      {wants && <Button label="Wants and market alerts" onPress={wants} />}
      {!!alerts.unread && (
        <Button label="Mark all read" icon={Check} onPress={() => mark(alerts.visible.map(n => n.id))} />
      )}
      {!alerts.visible.length && <T color={c.muted}>No recent alerts for this deck</T>}
      {alerts.visible.map(n => (
        <Row
          key={n.id}
          icon={n.gift ? Gift : Bell}
          title={n.title}
          detail={n.detail}
          amount={prefs.read.includes(n.id) ? undefined : 'New'}
          onPress={() => {
            mark([n.id])
            open(n)
          }}
        />
      ))}
    </>
  )
}
export function AlertSettings({ options: { prefs, save } }: { options: Options }) {
  return (
    <>
      <Small>In-app alerts</Small>
      <T size={13}>Only while using this deck. Nothing from this inbox appears on your lock screen.</T>
      {['Payments', 'Gifts', 'Collectibles', 'Market', 'Wants'].map(group => (
        <Row
          key={group}
          icon={Bell}
          title={group}
          amount={prefs.muted.includes(group) ? 'Off' : 'On'}
          onPress={() => save({ muted: toggle(prefs.muted, group) })}
        />
      ))}
    </>
  )
}
export function LiveWants({ options, alerts, open }: { options: Options; alerts: Alerts; open: (c: Card) => void }) {
  const [edit, pick] = useState('')
  const { prefs } = options
  return (
    <>
      <T>
        Yours checks watched IDs with GorillaPool every three minutes while this deck is open. Edition alerts cover the
        lowest 100 indexed asks per set.
      </T>
      {!prefs.wants.length ? (
        <T>Open a listing or a missing edition to set a price alert.</T>
      ) : (
        <>
          <Button
            label={alerts.result ? 'Refresh matches' : 'Checking…'}
            disabled={!alerts.result}
            onPress={alerts.refresh}
          />
          {alerts.result && <Small>Checked {new Date(alerts.result.at).toLocaleTimeString()}</Small>}
          {prefs.wants.map(w => {
            const match = alerts.result?.items.find(v => v.key === w.key)
            const card = match?.card
            return (
              <View style={{ gap: 8 }} key={w.key}>
                <Row
                  title={w.name}
                  detail={w.limit ? 'Target · ' + w.limit + ' sats' : 'Any price'}
                  amount={
                    match?.error ? 'Unavailable' : card?.market ? card.market.sats + ' sats' : match ? 'No match' : '…'
                  }
                  onPress={() => pick(edit === w.key ? '' : w.key)}
                />
                {edit === w.key && (
                  <>
                    {card && <Button label="View listing" primary onPress={() => open(card)} />}
                    <WantButton options={options} name={w.name} id={w.key} />
                  </>
                )}
              </View>
            )
          })}
        </>
      )}
    </>
  )
}

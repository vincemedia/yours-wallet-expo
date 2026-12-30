import React, { useEffect, useState } from 'react'
import { View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'
import { addressNetwork } from '@bsv/expo-wallet-toolbox/core/pay/rails'
import { Field, Pills } from './Browse'
import { Button, Small, T, Row, useColors, bsv } from './UI'
import { ShareRequest } from './PaymentDetails'
import { addressRequest } from './paymentReview'
import type { WalletView } from './Wallet'
import { Trend } from './Trend'
import { cashHistory, portfolioDecks, fiatValue } from './portfolio'
import type { Options } from './preferences'
import { readIndex } from './market'

export function useFiat(unit?: string) {
  const [fx, set] = useState<{ unit: string; value?: number; date?: string }>()
  useEffect(() => {
    if (!unit || !['GBP', 'EUR', 'CAD', 'JPY'].includes(unit)) return
    const controller = new AbortController()
    const lookup = () =>
      void readIndex('https://api.frankfurter.dev/v1/latest?base=USD&symbols=' + unit, controller.signal)
        .then(result => {
          if (result?.base !== 'USD' || typeof result.date !== 'string' || typeof result.rates?.[unit] !== 'number')
            throw Error()
          if (!controller.signal.aborted) set({ unit, value: result.rates[unit], date: result.date })
        })
        .catch(() => {
          if (!controller.signal.aborted) set({ unit })
        })
    lookup()
    const timer = setInterval(lookup, 3600000)
    return () => {
      clearInterval(timer)
      controller.abort()
    }
  }, [unit])
  return fx?.unit === unit ? fx : undefined
}
export function cashDisplay(sats: number, unit: string, price?: number, rate?: number) {
  if (unit === 'Auto') return
  if (unit === 'sats') return sats.toLocaleString('en-US') + ' sats'
  return fiatValue(sats, price, unit, rate) ?? bsv(sats / 1e8)
}
export function Annotation({ options: { prefs, save }, id }: { options: Options; id: string }) {
  const old = prefs.notes[id]
  const [note, edit] = useState(old?.note ?? '')
  const [category, choose] = useState(old?.category ?? 'None')
  const same = (old?.note ?? '') === note && (old?.category ?? 'None') === category
  return (
    <>
      <Small>Private on this device</Small>
      <Field label="Add a note" value={note} onChange={v => edit(v.slice(0, 280))} />
      <Pills
        labels={['None', 'Personal', 'Business', 'Gift', 'Collection', 'Transfer']}
        value={category}
        choose={choose}
      />
      <Button
        label={same && old ? 'Saved' : 'Save details'}
        disabled={same}
        onPress={() => save({ notes: { ...prefs.notes, [id]: { note, category } } })}
      />
    </>
  )
}
export function SavedRequests({ options: { prefs, save }, network }: { options: Options; network: string }) {
  const [shown, show] = useState<number>()
  return (
    <>
      <T>Save a request from Receive to show its code again. A saved request does not track payment status.</T>
      {prefs.requests
        .filter(r => addressNetwork(r.address) === network)
        .map(r => (
          <View key={r.at} style={{ gap: 10 }}>
            <Row
              title={r.sats ? r.sats + ' sats' : 'Any amount'}
              detail={new Date(r.at).toLocaleString()}
              onPress={() => show(shown === r.at ? undefined : r.at)}
            />
            {shown === r.at && (
              <>
                <View style={{ backgroundColor: 'white', padding: 18, borderRadius: 18, alignSelf: 'center' }}>
                  <QRCode value={addressRequest(r.address, r.sats)} size={176} />
                </View>
                <T selectable>{r.address}</T>
                <ShareRequest address={r.address} sats={r.sats} />
                <Button
                  label="Remove request"
                  onPress={() => save({ requests: prefs.requests.filter(v => v !== r) })}
                />
              </>
            )}
          </View>
        ))}
    </>
  )
}
export function Ledger({
  live,
  active,
  events,
  decks,
  hidden,
  options,
  unit,
  showHistory
}: { live: NonNullable<WalletView['live']>; options: Options; unit: string; showHistory: () => void } & Pick<
  WalletView,
  'active' | 'events' | 'decks' | 'hidden'
>) {
  const c = useColors()
  const complete = !live.historyError && events.length === live.historyTotal
  const flow = cashHistory(events, active.sats ?? 0)
  const included = portfolioDecks(decks, live.network)
  const total = included.reduce((sum, d) => sum + d.sats!, 0)
  return (
    <>
      <Small>Cash display</Small>
      <Pills
        labels={
          live.network === 'main' ? ['Auto', 'BSV', 'sats', 'USD', 'EUR', 'GBP', 'CAD', 'JPY'] : ['Auto', 'BSV', 'sats']
        }
        value={unit}
        choose={unit => options.save({ unit })}
      />
      {hidden ? (
        <T>Show balances in Cash to view portfolio details.</T>
      ) : (
        <>
          <Row
            title="Spendable"
            amount={active.sats === undefined ? '—' : active.sats + ' sats'}
            detail={
              live.balanceError
                ? 'Last known balance'
                : live.balanceAt
                  ? new Date(live.balanceAt).toLocaleString()
                  : undefined
            }
          />
          {!complete ? (
            <Button
              label={live.historyLoading ? 'Reading history…' : 'Load full history'}
              disabled={live.historyLoading}
              onPress={live.loadAll}
            />
          ) : (
            <>
              <Row
                title="Pending activity"
                detail="May already be spendable"
                amount={'+' + flow.pendingIn + ' / −' + flow.pendingOut + ' sats'}
              />
              <Small>Balance history · BSV</Small>
              {active.sats !== undefined && !live.balanceError && flow.series.length ? (
                <Trend series={flow.series} unit="bsv" label="Estimated daily BSV balance" />
              ) : (
                <T>History needs a current balance and dated records.</T>
              )}
              <T size={12} color={c.muted}>
                Estimated from wallet activity and today’s balance. Includes unconfirmed changes. Fees are part of
                debits.
              </T>
              <Small>Monthly activity · sats</Small>
              {flow.months.map(([month, flow]) => (
                <Row
                  key={month}
                  title={month}
                  detail={'Received ' + flow.received.toLocaleString()}
                  amount={'Spent ' + flow.spent.toLocaleString()}
                />
              ))}
            </>
          )}
          <Button label="Activity and export" onPress={showHistory} />
          <Small>Combined cash · {included.length} decks</Small>
          {included.length ? (
            <>
              <T size={24} weight="heavy">
                {total.toLocaleString()} sats
              </T>
              {included.map(d => (
                <Row
                  key={d.id}
                  title={d.name}
                  detail={new Date(d.balanceAt!).toLocaleString()}
                  amount={d.sats + ' sats'}
                />
              ))}
            </>
          ) : (
            <T>No decks included</T>
          )}
          <T color={c.muted}>
            Use Customize deck to include a wallet. Totals use last-seen balances on this network since unlock. Watched
            addresses and collectibles are excluded.
          </T>
        </>
      )}
    </>
  )
}

import { useWallet } from '@bsv/expo-wallet-toolbox/core/context/WalletContext'
import { paymentBreakdown, statusLabel } from './receipt'
import { usePageState } from './PageState'
import React, { useState } from 'react'
import { Alert, Share, View } from 'react-native'
import * as Clipboard from 'expo-clipboard'
import QRCode from 'react-native-qrcode-svg'
import { ArrowDownLeft, ArrowUpRight, Tag, Copy, Download } from 'lucide-react-native'
import { ASSET_NOTES } from '@/showcase/lib/data/asset-notes'
import { trail } from '@/showcase/lib/data/market'
import { Trend } from './Trend'
import { Button, Row, Small, T, bsv, useColors } from './UI'
import { Field, Pills } from './Browse'
import { cardById } from './demo'
import type { Activity, Card, Currency, Deck } from './model'
import { exportRecords } from './records'

export function DemoCode({ deck }: { deck: Deck }) {
  const code = 'yours-demo:' + encodeURIComponent(deck.handle ?? deck.id)
  return (
    <View style={{ alignSelf: 'center', padding: 16, borderRadius: 18, backgroundColor: 'white' }}>
      <QRCode value={code} size={180} />
    </View>
  )
}
export function AssetInfo({ coin }: { coin: Currency & { kind: string; change24h: number } }) {
  const info = ASSET_NOTES[coin.id]
  return (
    <>
      <Trend
        label={coin.ticker + ' price history'}
        unit="price"
        series={trail({
          seed: 'price:' + coin.id,
          end: coin.price!,
          change: coin.change24h,
          days: 365,
          swing: coin.kind === 'stable' ? 0.0012 : 0.035
        })}
      />
      {info && (
        <>
          <Small>{info.kind}</Small>
          <T>{info.what}</T>
          <T>{info.issuer}</T>
          <T>{info.caution}</T>
          {info.perk && <T>{info.perk.body}</T>}
          {info.stats?.map(s => (
            <Row key={s.label} title={s.label} amount={s.value} />
          ))}
        </>
      )}
    </>
  )
}
function amount(e: Activity, hidden: boolean) {
  if (e.quotedBsv !== undefined) return hidden ? '••••' : 'Quote · ' + bsv(e.quotedBsv)
  if (!e.sats && !e.amount) return
  if (hidden) return '••••'
  return e.sats
    ? bsv(e.sats / 1e8)
    : [e.amount?.toLocaleString('en-US', { maximumFractionDigits: 8 }), e.assetId?.toUpperCase()].join(' ')
}
export function HistoryList({
  pending,
  incomplete,
  events,
  hidden,
  full,
  open
}: {
  pending?: boolean
  incomplete?: boolean
  events: Activity[]
  hidden: boolean
  full: boolean
  open: (id: string) => void
}) {
  const [query, search] = usePageState('activity', ''),
    [direction, set] = usePageState('direction', 'All')
  const c = useColors()
  const [limit, more] = usePageState('limit', 20)
  const filtered = full
    ? events.filter(e => {
        const delta = e.direction ?? e.sats ?? e.amount ?? 0
        return (
          (direction === 'All' || (direction === 'Sent' ? delta < 0 : delta > 0 || !!e.credit)) &&
          [e.text, e.detail, e.note, e.category, e.assetId, e.credit?.assetId, e.txid, e.at]
            .join(' ')
            .toLowerCase()
            .includes(query.trim().toLowerCase())
        )
      })
    : events.slice(0, 8)
  return (
    <>
      {full && (
        <>
          <Field label="Search activity" value={query} onChange={search} search />
          <Pills labels={['All', 'Sent', 'Received']} value={direction} choose={set} />
          {!!filtered.length && !incomplete && !hidden && (
            <Button
              icon={Download}
              label="Share filtered CSV"
              onPress={() =>
                Alert.alert('Share activity?', 'The selected records may include amounts, notes and transaction IDs.', [
                  { text: 'Cancel' },
                  {
                    text: 'Share',
                    onPress: () =>
                      void Share.share({ message: exportRecords(filtered) }).catch(() =>
                        Alert.alert('Sharing unavailable')
                      )
                  }
                ])
              }
            />
          )}
        </>
      )}
      {filtered.slice(0, limit).map(e => (
        <Row
          key={e.id}
          title={e.text}
          detail={
            e.credit && !hidden
              ? '+' + e.credit.amount + ' ' + e.credit.assetId.toUpperCase()
              : [
                  e.id.startsWith('demo-') ? e.detail : statusLabel(e.detail),
                  !e.id.startsWith('demo-') && e.at ? new Date(e.at).toLocaleDateString() : undefined
                ]
                  .filter(Boolean)
                  .join(' · ')
          }
          amount={amount(e, hidden)}
          icon={
            e.quotedBsv !== undefined
              ? Tag
              : (e.direction ?? e.sats ?? e.amount ?? 0) < 0
                ? ArrowUpRight
                : ArrowDownLeft
          }
          onPress={() => open(e.id)}
        />
      ))}
      {filtered.length > limit && <Button label="Show more" onPress={() => more(limit + 20)} />}
      {!pending && !filtered.length && (
        <T color={c.muted}>
          {incomplete
            ? 'No matches in the activity loaded so far.'
            : events.length
              ? 'No matching activity'
              : 'No activity yet'}
        </T>
      )}
    </>
  )
}
function PaidAmount({ txid, delta }: { txid: string; delta: number }) {
  const { storage } = useWallet()
  const [result, set] = useState<Awaited<ReturnType<typeof paymentBreakdown>>>()
  React.useEffect(() => {
    let active = true
    if (storage)
      void paymentBreakdown(storage, txid, delta)
        .then(value => {
          if (active) set(value)
        })
        .catch(() => {})
    return () => {
      active = false
    }
  }, [storage, txid, delta])
  if (!result) return <T>Total debited · {-delta} sats including any fee</T>
  return (
    <View style={{ gap: 6 }}>
      <T>Sent · {result.sent} sats</T>
      <T>Network fee · {result.fee} sats</T>
      <T weight="bold">Total debited · {-delta} sats</T>
    </View>
  )
}

export function RecordView({
  account,
  event,
  hidden,
  demo,
  show
}: {
  account?: string
  event?: Activity
  hidden: boolean
  demo: boolean
  show: (item: Card) => void
}) {
  const [copied, set] = useState(false)
  if (!event) return <T>Record unavailable</T>
  const item = demo && event.cardId && cardById(event.cardId)
  return (
    <>
      <Small>{demo ? 'Sample activity' : (account ?? 'Transaction')}</Small>
      <T size={24} weight="heavy">
        {event.text}
      </T>
      <T>{demo ? event.detail : statusLabel(event.detail)}</T>
      {!demo &&
        !hidden &&
        event.txid &&
        event.sats !== undefined &&
        event.sats < 0 &&
        (event.detail === 'unproven' || event.detail === 'completed') && (
          <PaidAmount key={event.txid + ':' + event.sats} txid={event.txid} delta={event.sats} />
        )}
      {!!event.at && <T>{new Date(event.at).toLocaleString()}</T>}
      {!!amount(event, hidden) && (
        <T weight="heavy" size={24}>
          {amount(event, hidden)}
        </T>
      )}
      {event.credit && (
        <T weight="heavy" size={22}>
          Received {hidden ? '••••' : event.credit.amount + ' ' + event.credit.assetId.toUpperCase()}
        </T>
      )}
      {!!event.note && <T>{event.note}</T>}
      {!!item && <Row title={item.name} art={item} onPress={() => show(item)} />}
      {!!event.txid && (
        <>
          <Small>Transaction ID</Small>
          <T>{event.txid}</T>
          <Button
            label={copied ? 'Copied' : 'Copy transaction ID'}
            icon={Copy}
            onPress={() =>
              void Clipboard.setStringAsync(event.txid!)
                .then(set)
                .catch(() => Alert.alert('Copy failed'))
            }
          />
        </>
      )}
    </>
  )
}

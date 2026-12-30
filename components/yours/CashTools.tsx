import { Trend } from './Trend'
import { personaFor } from '@/showcase/lib/data/personas'
import { cardById } from './demo'
import React, { useState } from 'react'
import { Keyboard, Pressable, View } from 'react-native'
import Svg, { Polyline } from 'react-native-svg'
import { ArrowDownUp, CheckCircle2, ExternalLink, UserRound } from 'lucide-react-native'
import { trail } from '@/showcase/lib/data/market'
import { SPREAD } from '@/showcase/lib/data/swap'
import type { Asset } from '@/showcase/lib/types'
import type { Tools } from './CollectionTools'
import type { Card, Deck } from './model'
import { recipients, destinationLabel, destination, fromDollars, parseAmount, swapQuote } from './payments'
import { Field, Pills } from './Browse'
import { Button, IconButton, Row, Small, T, row, spread, usd, useColors } from './UI'

export function unitPrice(value: number) {
  return value >= 1
    ? usd(value)
    : '$' + value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 8 })
}
const display = (amount: number, coin: Asset) =>
  amount.toLocaleString('en-US', { maximumFractionDigits: coin.decimals, useGrouping: false }) + ' ' + coin.ticker
function Assets({ coins, value, choose }: { coins: Asset[]; value: Asset; choose: (asset: Asset) => void }) {
  return (
    <Pills
      labels={coins.map(a => a.ticker)}
      value={value.ticker}
      choose={ticker => choose(coins.find(a => a.ticker === ticker)!)}
    />
  )
}
function Available({ coin, hidden, max }: { coin: Asset; hidden: boolean; max: () => void }) {
  const c = useColors()
  return hidden ? null : (
    <View style={spread}>
      <T color={c.muted} size={13}>
        {display(coin.balance, coin)} available
      </T>
      <Button label="Max" small disabled={!coin.balance} onPress={max} />
    </View>
  )
}
const precision = (coin: Asset) =>
  coin.decimals
    ? 'Use up to ' + coin.decimals + ' decimal places for ' + coin.ticker + '.'
    : 'Enter a whole number of ' + coin.ticker + '.'
type Payment = Tools & { hidden: boolean; complete: () => void }
export function DemoSwap({ account, confirm, hidden, complete, target = 'bsv' }: Payment & { target?: string }) {
  const { coins } = account
  const [to, setTo] = useState(() => coins.find(c => c.id === target) ?? coins[0]),
    [from, setFrom] = useState(
      () => coins.find(c => c.id !== to.id && c.balance > 0) ?? coins.find(c => c.id !== to.id)!
    ),
    [input, edit] = useState('')
  const amount = parseAmount(input, from.decimals)
  const quote = amount && swapQuote(from, to, amount)
  const c = useColors()
  const flip = () => {
    setFrom(to)
    setTo(from)
    edit('')
  }
  const error =
    !input || quote
      ? null
      : !amount
        ? precision(from)
        : amount > from.balance
          ? 'Insufficient ' + from.ticker + ' balance.'
          : 'Amount too small for ' + to.ticker + '.'
  return (
    <>
      <Small>From</Small>
      <Assets
        coins={coins}
        value={from}
        choose={a => {
          if (a.id === to.id) flip()
          else if (a.id !== from.id) {
            setFrom(a)
            edit('')
          }
        }}
      />
      <Field numeric value={input} onChange={edit} label="Amount" />
      <Available hidden={hidden} coin={from} max={() => edit(from.balance.toFixed(from.decimals))} />
      <View style={spread}>
        <Small>To</Small>
        <IconButton icon={ArrowDownUp} label="Reverse assets" onPress={flip} />
      </View>
      <Assets coins={coins} value={to} choose={a => (a.id === from.id ? flip() : setTo(a))} />
      <View style={{ gap: 9, padding: 16, borderRadius: 20, backgroundColor: c.raised }}>
        <T color={c.muted}>
          1 {from.ticker} ≈ {(from.price / to.price).toLocaleString('en-US', { maximumFractionDigits: 8 })} {to.ticker}
        </T>
        <T color={c.muted}>
          Fee {SPREAD * 100}%{quote ? ' · ' + unitPrice(quote.fee) : ''}
        </T>
        <T weight="heavy" size={22}>
          Receive {quote ? display(quote.received, to) : '—'}
        </T>
      </View>
      {error && <T color={c.muted}>{error}</T>}
      <Button
        label="Review swap"
        primary
        disabled={!quote}
        onPress={() => {
          if (amount && quote)
            confirm(
              { kind: 'swap', id: from.id, target: to.id, amount },
              'Swap ' +
                display(amount, from) +
                ' for ' +
                display(quote.received, to) +
                '?\nIncludes the ' +
                SPREAD * 100 +
                '% fee.',
              complete
            )
        }}
      />
    </>
  )
}

export function DemoSend({
  account,
  active,
  decks,
  confirm,
  card,
  asset,
  preselected,
  hidden,
  complete
}: Payment & { decks: Deck[]; card?: Card; asset?: string; preselected?: string }) {
  const { coins } = account
  const [coin, pick] = useState(coins.find(a => a.id === asset) ?? coins[0])
  const [input, edit] = useState(''),
    [dollars, setDollars] = useState(false)
  const [recipient, to] = useState(preselected ?? ''),
    [note, write] = useState(''),
    [wrap, wrapGift] = useState(false)
  const c = useColors()
  const amount = card ? undefined : dollars ? fromDollars(input, coin) : parseAmount(input, coin.decimals)
  const target = destination(recipient, decks)
  const results = target ? [] : recipients(recipient, decks, active.id)
  const [more, expand] = useState(false)
  const error =
    card || !input
      ? null
      : !amount
        ? dollars
          ? 'Enter a USD amount that buys at least one unit.'
          : precision(coin)
        : amount > coin.balance
          ? 'Insufficient ' + coin.ticker + ' balance.'
          : null
  const problem = !recipient.trim()
    ? null
    : !target
      ? results.length
        ? null
        : 'No matches. Enter a full paymail or identity key.'
      : target.id === active.id
        ? 'Choose a different deck.'
        : null
  const options = results.length > 0 && (
    <>
      <Small>{recipient.trim() ? 'Matching recipients' : 'Your decks and sample contacts'}</Small>
      {results.slice(0, more ? undefined : 6).map(d => {
        const deck = decks.find(item => item.id === d.id)
        const profile = d.contact ? personaFor(d.contact) : undefined
        const art = deck
          ? (deck.cards.find(item => item.id === deck.avatar) ?? deck.cards[0])
          : cardById(profile?.avatarItem ?? profile?.owns[0] ?? '')
        return (
          <Row
            key={d.id}
            title={d.name}
            detail={d.contact ? d.id + ' · ' + d.handle : 'Your deck · ' + d.handle}
            icon={UserRound}
            art={art}
            onPress={() => {
              Keyboard.dismiss()
              to(d.id)
            }}
          />
        )
      })}
      {!more && results.length > 6 && <Button label="Show all recipients" onPress={() => expand(true)} />}
    </>
  )
  const valid = !!target && !problem && !error && (card || amount)
  return (
    <>
      {card ? (
        <>
          <Row title={card.name} art={card} />
          <Pills
            labels={['Send directly', 'Wrap as a gift']}
            value={wrap ? 'Wrap as a gift' : 'Send directly'}
            choose={v => wrapGift(v === 'Wrap as a gift')}
          />
        </>
      ) : (
        <>
          <Assets
            coins={coins}
            value={coin}
            choose={a => {
              pick(a)
              edit('')
            }}
          />
          <View style={row}>
            <View style={{ flex: 1 }}>
              <Field label={'Amount in ' + (dollars ? 'USD' : coin.ticker)} numeric value={input} onChange={edit} />
            </View>
            <Button
              small
              label={dollars ? coin.ticker : 'USD'}
              onPress={() => {
                setDollars(!dollars)
                edit('')
              }}
            />
          </View>
          <Available
            hidden={hidden}
            coin={coin}
            max={() => {
              setDollars(false)
              edit(coin.balance.toFixed(coin.decimals))
            }}
          />
          {error ? (
            <T color={c.muted}>{error}</T>
          ) : (
            !!amount && (
              <T color={c.muted}>
                {display(amount, coin)} ≈ {usd(amount * coin.price)}
              </T>
            )
          )}
        </>
      )}
      <Field
        search
        label="Recipient or sample handle"
        value={recipient}
        onChange={v => {
          to(v)
          expand(false)
        }}
      />
      {!!recipient.trim() && options}
      {problem && <T color={c.muted}>{problem}</T>}
      {target && !problem && (
        <View style={[row, { backgroundColor: c.raised, padding: 12, borderRadius: 16 }]}>
          {target.external ? <ExternalLink size={20} color={c.muted} /> : <CheckCircle2 size={20} color={c.green} />}
          <View style={{ flex: 1 }}>
            <T weight="bold">{target.name}</T>
            <T color={c.muted} size={13}>
              {destinationLabel(recipient, target)}
            </T>
          </View>
          <Button small label="Change" onPress={() => to('')} />
        </View>
      )}
      <Field label="Add a note" value={note} onChange={v => write(v.slice(0, 200))} />
      <Button
        primary
        label="Review send"
        disabled={!valid}
        onPress={() => {
          if (valid && target)
            confirm(
              { kind: 'send', recipient: recipient.trim(), wrap, note: note.trim(), amount, id: card?.id ?? coin.id },
              (wrap ? 'Gift-wrap and send ' : 'Send ') +
                (card?.name ?? display(amount!, coin)) +
                ' to ' +
                target.name +
                '?',
              complete
            )
        }}
      />
      {!recipient.trim() && options}
    </>
  )
}

export function CashTotal({
  account,
  active,
  hidden,
  open
}: {
  account: Tools['account']
  active: Deck
  hidden: boolean
  open: () => void
}) {
  const c = useColors()
  const [expanded, toggle] = useState(false)
  const cash = account.coins.reduce((sum, a) => sum + a.balance * a.price, 0)
  const cards = active.summary?.cardsUsd ?? 0
  const change = account.coins.reduce((sum, a) => sum + a.change24h * a.balance * a.price, 0) / Math.max(1, cash)
  const values = trail({ seed: 'deck:' + account.id, end: cash + cards, change, days: 30, swing: 0.02 })
  const lo = Math.min(...values),
    range = Math.max(...values) - lo || 1
  return (
    <>
      <View style={row}>
        <T size={38} weight="heavy" style={{ flex: 1 }} adjustsFontSizeToFit numberOfLines={1}>
          {hidden ? '••••' : usd(cash + cards)}
        </T>
        {!hidden && cash + cards > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Deck history"
            accessibilityState={{ expanded }}
            hitSlop={6}
            onPress={() => toggle(!expanded)}
          >
            <Svg width={92} height={42} viewBox="0 0 92 42">
              <Polyline
                points={values
                  .map((v, i) => [1 + (i * 90) / (values.length - 1), 39 - ((v - lo) * 36) / range].join(','))
                  .join(' ')}
                stroke={c.green}
                strokeWidth={2.2}
                strokeLinejoin="round"
                fill="none"
              />
            </Svg>
          </Pressable>
        )}
      </View>
      {!hidden && expanded && <Trend label="Deck value history" series={values} />}
      <Pressable onPress={open} accessibilityRole="button">
        <T size={13} color={c.muted}>
          {hidden ? '••••' : usd(cash)} in coins ·{' '}
          <T size={13} weight="bold" style={{ textDecorationLine: 'underline' }}>
            {hidden ? '••••' : usd(cards)} in collectibles
          </T>
        </T>
      </Pressable>
    </>
  )
}

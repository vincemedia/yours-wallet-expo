import { Tear, GiftWrap } from './Wrapping'
import { usePageState } from './PageState'
import React, { useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ArrowRight, Minus, Plus, Sparkles } from 'lucide-react-native'
import { ThemeContext, useTheme } from '@bsv/expo-wallet-toolbox/core/theme/ThemeContext'
import Sheet from '@bsv/expo-wallet-toolbox/ui/components/ui/Sheet'
import { liveDrop } from '@/showcase/lib/data/launchpad'
import { BSV_USD } from '@/showcase/lib/data/market'
import { Bamboo } from './Bamboo'
import { Gallery, Inspect } from './Browse'
import { cardById, cardsPerPack, packCost, type DemoAction } from './demo'
import { destination, destinationLabel } from './payments'
import type { Deck } from './model'
import type { Sample } from './play'
import type { Tools } from './CollectionTools'
import { Button, IconButton, Gradient, Small, T, bsv, usd, row, spread, useColors } from './UI'

const wrapper = require('@/showcase/public/collectibles/pixel-foxes-cover.webp')
const price = (quantity: number) => packCost(quantity) / 1e8

export function Drop({
  account,
  remaining,
  mint,
  open,
  collection
}: {
  account: Sample
  remaining: number
  mint: () => void
  open: (id: string) => void
  collection: () => void
}) {
  const c = useColors()
  const minted = liveDrop.supply - remaining
  const waiting = account.boosters.filter(p => !p.opened)
  const opened = account.boosters.length - waiting.length
  return (
    <View style={{ borderRadius: 26, backgroundColor: c.raised, overflow: 'hidden' }}>
      <View style={{ aspectRatio: 1.32, alignItems: 'center', justifyContent: 'center' }}>
        <Image
          source={wrapper}
          contentFit="cover"
          blurRadius={35}
          style={[StyleSheet.absoluteFill, { opacity: 0.65 }]}
        />
        <Gradient stops={['#00000010', '#00000043', c.raised]} />
        <Image
          source={wrapper}
          contentFit="contain"
          accessibilityLabel="Pixel Foxes booster pack"
          style={{ width: '66%', height: '87%', transform: [{ rotate: '6deg' }] }}
        />
        <View
          style={{
            position: 'absolute',
            top: 14,
            left: 14,
            backgroundColor: c.green,
            borderRadius: 18,
            paddingVertical: 6,
            paddingHorizontal: 10
          }}
        >
          <T size={12} color={c.bg} weight="bold">
            {remaining ? '●  Minting now' : 'Sold out'}
          </T>
        </View>
      </View>
      <View style={{ padding: 16, paddingTop: 2, gap: 10 }}>
        <T size={23} weight="heavy">
          {liveDrop.name}
        </T>
        <T size={14} color={c.muted}>
          {liveDrop.blurb}
        </T>
        <View style={spread}>
          <T size={13} weight="bold">
            {minted.toLocaleString()} of {liveDrop.supply.toLocaleString()} minted
          </T>
          <T size={13} color={c.muted}>
            {remaining} left
          </T>
        </View>
        <View style={{ height: 7, borderRadius: 5, backgroundColor: c.line }}>
          <View
            style={{
              height: 7,
              borderRadius: 5,
              width: `${(100 * minted) / liveDrop.supply}%`,
              backgroundColor: c.green
            }}
          />
        </View>
        <View style={[row, { gap: 18, marginTop: 4 }]}>
          <View>
            <Small>Price</Small>
            <T size={20} weight="heavy">
              {bsv(price(1))}
            </T>
            <T size={12} color={c.muted}>
              {usd(price(1) * BSV_USD)}
            </T>
          </View>
          <Button
            primary
            style={{ flex: 1 }}
            icon={Sparkles}
            disabled={!remaining}
            label={remaining ? 'Mint a pack' : 'Sold out'}
            onPress={mint}
          />
        </View>
        {!!waiting.length && (
          <Button label={'Open sealed pack · ' + waiting.length + ' left'} onPress={() => open(waiting[0].id)} />
        )}
        {!!opened && <Button small label={opened + ' opened · See the cards'} onPress={collection} />}
      </View>
    </View>
  )
}

export type Review = { intent: DemoAction; message: string; done: () => void } | { error: string }

export function ReviewSheet({
  review,
  decks,
  account,
  remaining,
  hidden,
  dismiss,
  submit
}: {
  review: Review
  decks: Deck[]
  account: Sample
  remaining: number
  hidden: boolean
  dismiss: () => void
  submit: (a: DemoAction, done: () => void) => void
}) {
  const c = useColors(),
    theme = useTheme(),
    { bottom } = useSafeAreaInsets(),
    { height } = useWindowDimensions()
  const [quantity, change] = useState(1),
    [busy, start] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    []
  )
  const send = 'intent' in review && review.intent.kind === 'send' ? review.intent : undefined
  const gift = send?.wrap && cardById(send.id)
  const [sealed, seal] = useState(false)
  const to = send && destination(send.recipient, decks)
  const mint = 'intent' in review && review.intent.kind === 'mint'
  const balance = account.coins.find(a => a.id === 'bsv')?.balance ?? 0
  const affordable = Math.round(balance * 1e8) >= packCost(quantity)
  const total = price(quantity)
  const panel = { backgroundColor: c.surface, borderRadius: 18, padding: 16, gap: 11 }
  const title = busy
    ? 'Minting'
    : mint
      ? 'Mint a pack'
      : 'error' in review
        ? 'Demo action unavailable'
        : send
          ? send.wrap
            ? 'Review gift'
            : 'Review demo send'
          : 'Confirm demo action'
  const close = () => {
    if (!timer.current) dismiss()
  }
  function approve() {
    if (timer.current || !('intent' in review)) return
    const { intent, done } = review
    if (intent.kind !== 'mint') return submit(intent, done)
    if (!affordable || quantity > remaining) return
    start(true)
    timer.current = setTimeout(() => {
      timer.current = null
      start(false)
      submit({ ...intent, quantity }, done)
    }, 900)
  }
  return (
    <ThemeContext.Provider
      value={{
        ...theme,
        colors: {
          ...theme.colors,
          sheetBase: c.raised,
          sheetTop: c.raised,
          textPrimary: c.text,
          textSecondary: c.muted,
          fillSecondary: c.line,
          fillTertiary: c.line
        }
      }}
    >
      <Sheet
        visible
        fitContent
        heightPercent={0.94}
        onClose={close}
        dismissible={!busy}
        hideClose={busy}
        title={title}
        description={mint && !busy ? liveDrop.name : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={{ maxHeight: height * 0.94 - 112 }}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 10,
            paddingBottom: Math.max(bottom, 20),
            gap: 14
          }}
        >
          {busy ? (
            <View style={{ alignItems: 'center', gap: 18, paddingVertical: 54 }}>
              <Bamboo animate height={66} />
              <T color={c.muted}>Preparing your demo {quantity === 1 ? 'pack' : 'packs'}…</T>
            </View>
          ) : 'error' in review ? (
            <>
              <T>{review.error}</T>
              <Button label="Got it" onPress={close} />
            </>
          ) : mint ? (
            <>
              <View style={[panel, spread]}>
                <T weight="bold">Packs</T>
                <View style={row}>
                  <IconButton
                    label="One fewer"
                    icon={Minus}
                    disabled={quantity <= 1}
                    onPress={() => change(quantity - 1)}
                  />
                  <T size={22} weight="heavy" style={{ width: 34, textAlign: 'center' }}>
                    {quantity}
                  </T>
                  <IconButton
                    label="One more"
                    icon={Plus}
                    disabled={quantity >= Math.min(10, remaining)}
                    onPress={() => change(quantity + 1)}
                  />
                </View>
              </View>
              <View style={panel}>
                {[
                  ['Cards', String(cardsPerPack * quantity)],
                  ['Price each', bsv(price(1))],
                  ['Network fee', 'None in demo']
                ].map(([label, value]) => (
                  <View key={label} style={spread}>
                    <T size={14} color={c.muted}>
                      {label}
                    </T>
                    <T size={14} weight="bold">
                      {value}
                    </T>
                  </View>
                ))}
                <View style={[spread, { borderTopWidth: 1, borderTopColor: c.line, paddingTop: 12 }]}>
                  <T weight="bold">Total</T>
                  <View style={{ alignItems: 'flex-end' }}>
                    <T weight="heavy" size={20}>
                      {bsv(total)}
                    </T>
                    <T size={13} color={c.muted}>
                      {usd(total * BSV_USD)}
                    </T>
                  </View>
                </View>
              </View>
              <Button
                primary
                icon={Sparkles}
                disabled={!affordable || quantity > remaining}
                label={affordable ? 'Mint and open' : 'Not enough BSV'}
                onPress={approve}
              />
              <T size={13} color={c.muted} style={{ textAlign: 'center' }}>
                Demo · {account.name}
                {hidden ? '' : ' · ' + bsv(balance) + ' available'}
              </T>
            </>
          ) : (
            <>
              {gift && <GiftWrap card={gift} seal={seal} />}
              <T style={{ textAlign: 'center' }}>{review.message}</T>
              {send && to && (
                <View style={panel}>
                  <T weight="bold">{destinationLabel(send.recipient, to)}</T>
                  {to.external && <T color={c.muted}>This creates a sample receipt only. Nothing leaves the demo.</T>}
                  {!!send.note && <T color={c.muted}>{send.note}</T>}
                </View>
              )}
              <View style={row}>
                <Button style={{ flex: 1 }} label="Cancel" onPress={close} />
                <Button
                  style={{ flex: 1 }}
                  primary
                  disabled={!!gift && !sealed}
                  label={gift && !sealed ? 'Wrapping…' : 'Confirm'}
                  onPress={approve}
                />
              </View>
            </>
          )}
        </ScrollView>
      </Sheet>
    </ThemeContext.Provider>
  )
}

export function Booster({
  account,
  id,
  action,
  show,
  back,
  another
}: Tools & { id: string; another: (id: string) => void }) {
  const [index, step] = usePageState('reveal', 0)
  const c = useColors()
  const pack = account.boosters.find(p => p.id === id)
  if (!pack) return <Button label="Back to Launchpad" onPress={back} />
  if (!pack.opened)
    return (
      <>
        <Small>Pixel Foxes · {pack.cards.length} cards</Small>
        <Tear
          preview={cardById(pack.cards[0])}
          artwork={wrapper}
          open={() => action({ kind: 'openBooster', id }, () => {})}
        />
        <T color={c.muted} size={13} style={{ textAlign: 'center' }}>
          Tear across the top or tap to open. Sealed packs stay in Launchpad.
        </T>
      </>
    )
  const cards = pack.cards.map(key => cardById(key)!)
  const card = cards[index]
  const next = () => step(index + 1)
  const sealed = account.boosters.find(b => !b.opened)
  if (!card)
    return (
      <>
        <Small>{cards.length} cards collected</Small>
        {sealed && <Button primary label="Open next pack" onPress={() => another(sealed.id)} />}
        <Button label="Done" onPress={back} />
        <Gallery cards={cards} open={show} />
      </>
    )
  return (
    <>
      <View style={spread}>
        <Small>
          Card {index + 1} of {cards.length}
        </Small>
        <Button small label="See all cards" onPress={() => step(cards.length)} />
      </View>
      <Inspect key={index} card={card} next={next} />
      <T weight="heavy" size={20} style={{ textAlign: 'center' }}>
        {card.name}
      </T>
      <T color={c.muted} size={13} style={{ textAlign: 'center' }}>
        Tap to flip · Pinch to zoom · Swipe up for next
      </T>
      <Button
        icon={ArrowRight}
        primary
        label={index === cards.length - 1 ? 'Finish pack' : 'Next card'}
        onPress={next}
      />
    </>
  )
}

import React, { useEffect, useState } from 'react'
import { View, Pressable, TextInput, ScrollView, StyleSheet, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import Animated, { useAnimatedStyle, useSharedValue, withSpring, useReducedMotion } from 'react-native-reanimated'
import { usePageState } from './PageState'
import { Foil } from './Wrapping'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { Search, X } from 'lucide-react-native'
import { Bamboo } from './Bamboo'
import { Art, Gradient, Row, T, row, font, useColors, Button } from './UI'
import type { Card } from './model'

export function Field({
  value,
  onChange,
  label,
  numeric = false,
  search = false
}: {
  value: string
  onChange: (s: string) => void
  label: string
  numeric?: boolean
  search?: boolean
}) {
  const c = useColors()
  return (
    <View style={[row, { backgroundColor: c.raised, borderRadius: 17, paddingHorizontal: 14, minHeight: 46 }]}>
      {search && <Search size={17} color={c.muted} />}
      <TextInput
        value={value}
        onChangeText={onChange}
        autoCorrect={false}
        autoCapitalize="none"
        inputMode={numeric ? 'decimal' : 'text'}
        placeholder={label}
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        style={{ color: c.text, fontFamily: font.normal, fontSize: 15, flex: 1, paddingVertical: 10 }}
      />
      {!!value && (
        <Pressable accessibilityLabel="Clear" onPress={() => onChange('')} hitSlop={8}>
          <X size={17} color={c.muted} />
        </Pressable>
      )}
    </View>
  )
}
// Keep typing local so each key does not mount every matching image or re-render the album.
export function SearchBox({ value, commit, label }: { value: string; commit: (s: string) => void; label: string }) {
  const [draft, setDraft] = useState(value)
  const [last, remember] = useState(value)
  if (last !== value) {
    remember(value)
    setDraft(value)
  }
  useEffect(() => {
    if (draft === value) return
    const timeout = setTimeout(() => commit(draft), draft ? 240 : 0)
    return () => clearTimeout(timeout)
  }, [draft, value, commit])
  return <Field value={draft} onChange={setDraft} search label={label} />
}

export function Pills({ labels, value, choose }: { labels: string[]; value: string; choose: (s: string) => void }) {
  const c = useColors()
  return (
    <ScrollView
      horizontal
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
      contentContainerStyle={[row, { gap: 5 }]}
    >
      {labels.map(l => (
        <Pressable
          key={l}
          accessibilityRole="tab"
          accessibilityState={{ selected: l === value }}
          onPress={() => choose(l)}
          style={{
            backgroundColor: l === value ? c.green : c.raised,
            minHeight: 40,
            justifyContent: 'center',
            paddingVertical: 10,
            paddingHorizontal: 14,
            borderRadius: 24
          }}
        >
          <T color={l === value ? c.bg : c.muted} weight="bold" size={13}>
            {l}
          </T>
        </Pressable>
      ))}
    </ScrollView>
  )
}
export function Gallery({
  cards,
  open,
  list,
  caption
}: {
  cards: Card[]
  open: (card: Card) => void
  list?: boolean
  caption?: (card: Card) => string
}) {
  const [limit, more] = usePageState('gallery:' + (list ? 'list:' : 'grid:') + (cards[0]?.id ?? ''), list ? 6 : 12)
  const c = useColors()
  return (
    <View style={{ gap: 10 }}>
      <View
        style={{
          flexDirection: list ? 'column' : 'row',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          rowGap: 12
        }}
      >
        {cards.slice(0, limit).map(card =>
          list ? (
            <Row
              key={card.id}
              art={card}
              title={card.name}
              detail={caption?.(card) ?? card.set}
              onPress={() => open(card)}
            />
          ) : (
            <Pressable
              key={card.id}
              accessibilityRole="button"
              onPress={() => open(card)}
              style={{ width: '48.5%', gap: 4 }}
            >
              <Art card={card} style={{ aspectRatio: 1, width: '100%' }} radius={18} />
              <T weight="bold" numberOfLines={1}>
                {card.name}
              </T>
              <T size={12} color={c.muted} numberOfLines={1}>
                {caption?.(card) ?? card.set}
              </T>
            </Pressable>
          )
        )}
      </View>
      {!cards.length && <T color={c.muted}>No matches</T>}
      {limit < cards.length && (
        <Button label={'Show more · ' + (cards.length - limit)} onPress={() => more(limit + 12)} />
      )}
    </View>
  )
}
export function EmptyDeck({ loading }: { loading?: boolean }) {
  const { width, height } = useWindowDimensions()
  const size = Math.min(192, width * 0.52, Math.max(96, height * 0.5 - 236))

  return (
    <View style={{ alignItems: 'center', gap: 14, paddingVertical: 8 }}>
      <Image
        source={require('@/assets/yours/empty-deck.webp')}
        accessible={false}
        contentFit="contain"
        style={{ width: size, height: size }}
      />
      <T size={24} weight="bold" style={{ textAlign: 'center' }}>
        {loading ? 'Looking for collectibles…' : 'Your first collectible'}
      </T>
    </View>
  )
}

export function Packs({ count, open }: { count: number; open: () => void }) {
  const c = useColors()
  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      style={[
        row,
        { backgroundColor: c.surface, borderRadius: 22, borderWidth: 1, borderColor: c.line, padding: 16, gap: 16 }
      ]}
    >
      <View style={{ width: 72, height: 72, alignItems: 'center' }}>
        {[-18, 18, 0].map((r, i) => (
          <View
            key={i}
            style={{
              position: 'absolute',
              width: 45,
              height: 65,
              top: i === 2 ? 0 : 6,
              transform: [{ translateX: r * 0.73 }, { rotate: r + 'deg' }]
            }}
          >
            <Foil />
          </View>
        ))}
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <T weight="bold">Waiting to be opened</T>
        <T color={c.green} size={13} weight="bold">
          {count} pack{count === 1 ? '' : 's'}
        </T>
        <T color={c.muted} size={12}>
          Sent to you wrapped. Nobody knows what is inside until you tear it.
        </T>
      </View>
    </Pressable>
  )
}
export function Inspect({ card, next }: { card: Card; next?: () => void }) {
  const flipped = useSharedValue(0)
  const tap = Gesture.Tap().onEnd((_, ok) => {
    if (ok) flipped.value = withSpring(flipped.value > 90 ? 0 : 180, { damping: 20 })
  })
  const advance = Gesture.Pan()
    .enabled(!!next)
    .runOnJS(true)
    .activeOffsetY(-35)
    .failOffsetX([-40, 40])
    .onEnd(e => {
      if (e.translationY < -50) next?.()
    })
  const x = useSharedValue(0),
    y = useSharedValue(0),
    zoom = useSharedValue(1),
    reduce = useReducedMotion()
  const turn = Gesture.Pan()
    .activeOffsetX([-5, 5])
    .onUpdate(e => {
      x.value = e.translationX
      y.value = e.translationY
    })
    .onFinalize(() => {
      x.value = withSpring(0)
      y.value = withSpring(0)
    })
  const pinch = Gesture.Pinch()
    .onUpdate(e => {
      zoom.value = Math.max(1, Math.min(e.scale, 3))
    })
    .onFinalize(() => {
      zoom.value = withSpring(1)
    })
  const reverse = useAnimatedStyle(() => ({
    opacity: Math.cos(((flipped.value + (reduce ? 0 : x.value * 0.38)) * Math.PI) / 180) < 0 ? 1 : 0
  }))
  const style = useAnimatedStyle(() => ({
    transform: [
      { perspective: 840 },
      { rotateY: flipped.value + (reduce ? 0 : x.value * 0.38) + 'deg' },
      { rotateX: (reduce ? 0 : -y.value * 0.22) + 'deg' },
      { scale: zoom.value }
    ]
  }))
  const foil = useAnimatedStyle(() => ({ opacity: Math.min(0.33, Math.abs(x.value) / 360) }))
  return (
    <GestureDetector gesture={Gesture.Simultaneous(Gesture.Exclusive(turn, advance, tap), pinch)}>
      <Animated.View
        style={[
          {
            width: '87%',
            alignSelf: 'center',
            aspectRatio: Math.max(0.78, Math.min(1.3, card.shape ?? 1)),
            marginVertical: 18,
            borderRadius: 18,
            overflow: 'hidden',
            zIndex: 2
          },
          style
        ]}
      >
        <Art card={card} full fit="contain" style={StyleSheet.absoluteFill} />
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              transform: [{ rotateY: '180deg' }],
              justifyContent: 'center',
              alignItems: 'center',
              backgroundColor: '#141b25',
              gap: 12,
              padding: 22
            },
            reverse
          ]}
        >
          <Gradient stops={[...card.colors, '#091117']} />
          <Gradient stops={['#00000070', '#000000bc']} />
          <Bamboo height={48} />
          <T weight="heavy" color="#fff" size={23} style={{ textAlign: 'center' }}>
            {card.set}
          </T>
          <T weight="bold" color="#ddd">
            {card.name}
          </T>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, foil]}>
          <Gradient stops={['#9befff00', '#facaff', '#ffdf9a', '#ffffff00']} />
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  )
}

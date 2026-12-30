import { usePageState } from './PageState'
import React, { useMemo, useLayoutEffect } from 'react'
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { ChevronLeft, ChevronRight, ChevronsRight } from 'lucide-react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  Easing,
  useSharedValue,
  useAnimatedStyle,
  useReducedMotion,
  withTiming,
  type SharedValue
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { Bamboo } from './Bamboo'
import { Art, Gradient, IconButton, T, row, spread } from './UI'
import { coverFor, groupCards, type Card, type Deck } from './model'

export function Flap({ deck }: { deck: Deck }) {
  const art = deck.cards.find(c => c.id === deck.albumCover) ?? coverFor(deck.cards, deck.avatar)
  return (
    <View style={{ height: '46%', overflow: 'hidden', borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
      <Art card={art} full radius={0} style={StyleSheet.absoluteFill} />
      <Gradient horizontal stops={['#000000df', '#00000075', '#00000022']} />
      <Gradient stops={['#00000030', '#00000000', '#000000b5']} />
      <View
        style={{ flex: 1, paddingTop: 19, paddingHorizontal: 24, paddingBottom: 34, justifyContent: 'space-between' }}
      >
        <Bamboo height={21} wordmark />
        <T weight="heavy" size={34} color="#fff" numberOfLines={1} adjustsFontSizeToFit>
          {deck.name}
        </T>
      </View>
    </View>
  )
}
export function Album({
  deck,
  onOpen,
  owned
}: {
  deck: Deck
  owned?: ReadonlySet<string>
  onOpen: (item: Card) => void
}) {
  const [page, setPage] = usePageState('album', 0)
  const reduced = useReducedMotion()
  const width = Math.min(448, useWindowDimensions().width) - 52
  const sets = useMemo(() => groupCards(deck.cards), [deck.cards])
  const pages = useMemo(
    () =>
      sets.flatMap(cards =>
        Array.from({ length: Math.ceil(cards.length / 9) }, (_, i) => cards.slice(i * 9, i * 9 + 9))
      ),
    [sets]
  )
  const last = pages.length + 1
  const index = Math.min(page, last)
  const current = pages[index - 1]
  // The current page and its neighbours keep their keys through a turn.
  // Only transforms and light move during the drag, all on the UI thread.
  const turn = useSharedValue(0)
  const settling = useSharedValue(false)
  useLayoutEffect(() => {
    turn.set(0)
    settling.set(false)
  }, [index, turn, settling])
  const finish = (move: number) => {
    'worklet'
    if (settling.value) return
    settling.set(true)
    turn.set(
      withTiming(
        move,
        {
          duration: reduced ? 0 : Math.round(140 + 260 * Math.abs(move - turn.value)),
          easing: Easing.out(Easing.cubic)
        },
        done => {
          if (done && move) scheduleOnRN(setPage, index + move)
          else settling.set(false)
        }
      )
    )
  }
  function step(n: number) {
    if (index + n >= 0 && index + n <= last) finish(n)
  }
  const swipe = Gesture.Pan()
    .activeOffsetX([-14, 14])
    .failOffsetY([-14, 14])
    .onUpdate(e => {
      if (!settling.value && !reduced)
        turn.set(Math.max(index > 0 ? -1 : 0, Math.min(index < last ? 1 : 0, -e.translationX / width)))
    })
    .onFinalize((e, ok) => {
      if (settling.value) return
      if (!ok) {
        turn.set(withTiming(0, { duration: 160 }))
        return
      }
      const dx = e.translationX
      const n = dx < 0 ? 1 : -1
      const commit =
        (Math.abs(dx) > width * 0.2 || (Math.abs(dx) > 14 && e.velocityX * Math.sign(dx) > 320)) &&
        index + n >= 0 &&
        index + n <= last
      finish(commit ? n : 0)
    })
  return (
    <View style={{ borderRadius: 27, backgroundColor: '#111113', overflow: 'hidden', padding: 10 }}>
      <Gradient stops={['#27272c', '#111113', '#0b0b0d']} />
      <Image
        source={require('@/showcase/public/images/grain.png')}
        style={[StyleSheet.absoluteFill, { opacity: 0.22 }]}
        contentFit="cover"
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          inset: 5,
          borderWidth: 1,
          borderStyle: 'dashed',
          borderColor: '#ffffff28',
          borderRadius: 23
        }}
      />
      <GestureDetector gesture={swipe}>
        <View style={{ height: width / 0.73, overflow: 'hidden', borderRadius: 20 }}>
          {[index + 1, index, index - 1]
            .filter(i => i >= 0 && i <= last && (i === index || !reduced))
            .map(i => (
              <Leaf
                key={i}
                index={i}
                offset={i - index}
                turn={turn}
                deck={deck}
                owned={owned}
                current={pages[i - 1]}
                count={pages.length}
                sets={sets}
                onOpen={onOpen}
                openCover={() => (i === 0 ? step(1) : setPage(0))}
              />
            ))}
        </View>
      </GestureDetector>
      <View style={[spread, { marginTop: 10 }]}>
        <IconButton icon={ChevronLeft} label="Previous page" disabled={!index} onPress={() => step(-1)} />
        <T size={13} color="#bdbdc3">
          {index === 0 ? 'Front cover' : index === last ? 'Back cover' : current[0].set}
        </T>
        <IconButton icon={ChevronRight} label="Next page" disabled={index === last} onPress={() => step(1)} />
      </View>
    </View>
  )
}

type LeafProps = {
  index: number
  offset: number
  turn: SharedValue<number>
  deck: Deck
  current?: Card[]
  owned?: ReadonlySet<string>
  count: number
  sets: Card[][]
  onOpen: (item: Card) => void
  openCover: () => void
}
function Leaf({ owned, index, offset, turn, deck, current, count, sets, onOpen, openCover }: LeafProps) {
  const avatar = deck.cards.find(c => c.id === deck.avatar) ?? deck.cards[0]
  const hidden = offset !== 0
  const transform = useAnimatedStyle(() => {
    const progress = Math.max(0, Math.min(1, turn.value - offset))
    return {
      opacity: offset > 0 && turn.value <= 0 ? 0 : progress >= 1 ? 0 : 1,
      transform: [{ perspective: 1150 }, { rotateY: progress * 90 + 'deg' }]
    }
  })
  const shade = useAnimatedStyle(() => {
    const t = turn.value
    const lifted = (t < 0 ? -1 : 0) === offset
    return { opacity: Math.sin(Math.PI * Math.abs(t)) * (lifted ? 0.86 : 0.46) }
  })
  return (
    <Animated.View
      pointerEvents={hidden ? 'none' : 'auto'}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      style={[
        StyleSheet.absoluteFill,
        { transformOrigin: 'left center', overflow: 'hidden', borderRadius: 20, backgroundColor: '#19191d' },
        transform
      ]}
    >
      <Image
        source={require('@/showcase/public/images/grain.png')}
        style={[StyleSheet.absoluteFill, { opacity: 0.24 }]}
      />
      {current ? (
        <>
          <View style={{ height: 105, position: 'absolute', top: 0, left: 0, right: 0 }}>
            <Gradient stops={[current[0].colors[0] + '77', '#00000000']} />
          </View>
          <View style={[spread, { marginLeft: 25, padding: 12 }]}>
            <T weight="bold" color="white" numberOfLines={1} style={{ flex: 1 }}>
              {current[0].set}
            </T>
            <T color="#bbb" size={11}>
              {owned ? current.filter(card => owned.has(card.id)).length + ' / ' + current.length : current.length} HELD
            </T>
          </View>
          <View style={{ flex: 1, justifyContent: 'center', gap: 6, paddingLeft: 25, paddingRight: 12 }}>
            {[0, 1, 2].map(r => (
              <View key={r} style={[row, { gap: 6 }]}>
                <View
                  style={{
                    position: 'absolute',
                    left: -16,
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: '#080808'
                  }}
                />
                {[0, 1, 2].map(i => {
                  const card = current[r * 3 + i]
                  return (
                    <Pressable
                      key={i}
                      disabled={!card}
                      accessibilityLabel={card && owned && !owned.has(card.id) ? card.name + ', missing' : card?.name}
                      onPress={() => onOpen(card)}
                      style={{
                        flex: 1,
                        aspectRatio: 0.8,
                        borderRadius: 8,
                        opacity: card && owned && !owned.has(card.id) ? 0.45 : 1,
                        borderColor: '#ffffff19',
                        borderWidth: 1,
                        padding: 3,
                        backgroundColor: '#ffffff08'
                      }}
                    >
                      {card && <Art card={card} style={{ flex: 1 }} radius={5} fit="contain" />}
                    </Pressable>
                  )
                })}
              </View>
            ))}
          </View>
          <View style={[spread, { paddingHorizontal: 24, paddingVertical: 10 }]}>
            <Bamboo height={15} wordmark />
            <T color="#a7a7ae" size={12}>
              {index} / {count}
            </T>
          </View>
        </>
      ) : (
        <Pressable
          style={{ flex: 1 }}
          accessibilityRole="button"
          accessibilityLabel={index ? 'Back to front cover' : 'Open album'}
          onPress={openCover}
        >
          {!index && <Flap deck={deck} />}
          <View style={{ alignItems: 'center', flex: 1, justifyContent: 'center', gap: 18 }}>
            <Art
              card={avatar}
              radius={38}
              style={{
                width: 72,
                height: 72,
                borderWidth: 4,
                borderColor: '#17191e',
                marginTop: index ? 0 : -35
              }}
            />
            {!index && (
              <View style={[row, { marginTop: 'auto', gap: 6 }]}>
                {sets.slice(0, 6).map(s => (
                  <Art key={s[0].group} card={s[0]} style={{ height: 28, width: 28 }} radius={6} />
                ))}
                {sets.length > 6 && (
                  <T size={11} color="#eee">
                    +{sets.length - 6}
                  </T>
                )}
              </View>
            )}
            <View style={row}>
              <T color="#cdccd2" size={12} weight="bold" style={{ letterSpacing: 1.2 }}>
                {index ? 'THAT IS EVERYTHING' : 'SWIPE TO OPEN'}
              </T>
              <ChevronsRight color="#aaa" size={17} />
            </View>
          </View>
          <View style={[spread, { paddingVertical: 16, paddingHorizontal: 20 }]}>
            <T size={12} color="#ddd">
              {deck.cards.length} {deck.cards.length === 1 ? 'collectible' : 'collectibles'} · {sets.length}{' '}
              {sets.length === 1 ? 'set' : 'sets'}
            </T>
            <T size={10} color="#999" numberOfLines={1} style={{ flexShrink: 1 }}>
              {deck.handle}
            </T>
          </View>
        </Pressable>
      )}

      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, shade]}>
        <Gradient horizontal stops={['#000000d6', '#00000060', '#ffffff30', '#00000095']} />
      </Animated.View>
    </Animated.View>
  )
}

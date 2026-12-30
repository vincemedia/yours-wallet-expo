import React, { useEffect, useRef, useState } from 'react'
import { Platform, Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { File, Paths } from 'expo-file-system'
import { GLView, type ExpoWebGLRenderingContext as GL } from 'expo-gl'
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler'
import { captureRef, releaseCapture } from 'react-native-view-shot'
import { useReducedMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Rotate3D,
  SwatchBook,
  X
} from 'lucide-react-native'
import Svg, { Circle, Defs, RadialGradient, Stop, Rect } from 'react-native-svg'
import { deriveTint } from '@/showcase/lib/tint'
import { Art, Button, Gradient, IconButton, T, row, spread, useColors } from './UI'
import { Bamboo } from './Bamboo'
import { Pills, Inspect } from './Browse'
import { makeBox, type Pose } from './boxGL'
import { groupCards, type Card, type Deck } from './model'

// Only the print sheet is rasterized. It contains no navigation, balances, or keys.
function Stage({
  deck,
  cover,
  cards,
  height,
  expanded,
  open,
  toggle,
  browse,
  finish
}: {
  deck: Deck
  cover?: Card
  cards: Card[]
  height: number
  expanded: boolean
  open: boolean
  toggle: () => void
  browse: () => void
  finish: string
}) {
  const ref = useRef<View>(null),
    engine = useRef<ReturnType<typeof makeBox> | null>(null)
  const [ready, set] = useState(false),
    [failed, fail] = useState(false)
  const reduce = useReducedMotion()
  const active = useRef(true),
    frame = useRef(0),
    drag = useRef(false),
    drawing = useRef(false),
    canPull = useRef(false),
    target = useRef(open ? 1 : 0)
  // Keep the resting angle when magnifying the box instead of replaying its entrance.
  const pose = useRef<Pose>({ yaw: reduce || expanded ? 0 : 55, pitch: 0, pull: 0, open: open ? 1 : 0, polish: 0.58 })
  const draw = React.useCallback(() => engine.current?.draw(pose.current), [])
  const animate = React.useCallback(() => {
    cancelAnimationFrame(frame.current)
    let prev = performance.now()
    function tick() {
      if (!engine.current || !active.current) return
      const dt = Math.max(0.005, Math.min(0.045, (performance.now() - prev) / 1000))
      prev = performance.now()
      const p = pose.current
      const diff = target.current - p.open
      p.open += reduce ? diff : Math.sign(diff) * Math.min(Math.abs(diff), dt * 1.14)
      if (!drag.current) {
        const decay = reduce ? 0 : Math.exp(-dt * 9)
        p.yaw *= decay
        p.pitch *= decay
        p.pull *= decay
      }
      draw()
      if (p.open !== target.current || (!drag.current && Math.abs(p.yaw) + Math.abs(p.pitch) + p.pull > 0.04))
        frame.current = requestAnimationFrame(tick)
    }
    tick()
  }, [reduce, draw])
  useEffect(() => {
    target.current = open ? 1 : 0
    pose.current.polish = finish === 'Matte' ? 0.14 : finish === 'Metallic' ? 0.96 : finish === 'Foil' ? 1.3 : 0.58
    animate()
  }, [open, finish, animate])
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
      cancelAnimationFrame(frame.current)
      engine.current = null
    }
  }, [])
  // The cover and up to five thumbnails share one GL texture. Once all
  // bundled images have painted there is no need to re-encode or upload it.
  const painted = useRef(new Set<number>())
  async function start(gl: GL) {
    try {
      const renderer = makeBox(gl, Math.min(cards.length, 5))
      for (const ms of cover?.live ? [260, 1250, 2500] : [280, 800]) {
        await new Promise(resolve => setTimeout(resolve, ms))
        if (!active.current || !ref.current) return
        const complete = !cover?.live && painted.current.size >= (cover ? 1 : 0) + Math.min(5, cards.length)
        const uri = await captureRef(ref, {
          format: 'png',
          result: 'tmpfile',
          ...(Platform.OS === 'ios' ? { useRenderInContext: true } : { width: 892, height: 1184 })
        })
        try {
          if (!active.current) return
          renderer.texture(uri.startsWith('/') ? 'file://' + uri : uri)
          engine.current = renderer
          animate()
          set(true)
          if (complete) break
        } finally {
          setTimeout(() => releaseCapture(uri), 900)
        }
      }
    } catch {
      if (active.current && !engine.current) fail(true)
    }
  }
  function grip(y: number) {
    return open && cards.length > 0 && y < height * 0.4 && y > height * 0.1
  }
  // Gesture registers these callbacks now and reads the pose only on touch events.
  /* eslint-disable react-hooks/refs */
  const turn = Gesture.Pan()
    .runOnJS(true)
    .minDistance(6)
    .onStart(e => {
      drag.current = true
      canPull.current = grip(e.y - e.translationY)
      drawing.current = false
    })
    .onUpdate(e => {
      const p = pose.current
      if (canPull.current && -e.translationY > Math.abs(e.translationX) && e.translationY < -5) drawing.current = true
      if (drawing.current) p.pull = Math.max(0, Math.min(122, (-e.translationY * 276) / height))
      else {
        p.yaw = Math.max(-195, Math.min(195, e.translationX * 0.92))
        p.pitch = Math.max(-18, Math.min(18, e.translationY * 0.17))
      }
      draw()
    })
    .onEnd(e => {
      if (drawing.current && e.translationY < -40) browse()
    })
    .onFinalize(() => {
      drag.current = false
      animate()
    })
  /* eslint-enable react-hooks/refs */
  const tap = Gesture.Tap()
    .runOnJS(true)
    .maxDistance(8)
    .onEnd((e, ok) => {
      if (!ok) return
      if (grip(e.y)) browse()
      else toggle()
    })
  return (
    <GestureDetector gesture={Gesture.Exclusive(turn, tap)}>
      <View
        style={{ height, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}
        collapsable={false}
        accessible
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={(open ? 'Close ' : 'Open ') + deck.name + ' deck box'}
        onAccessibilityTap={toggle}
      >
        <View
          pointerEvents="none"
          style={{ position: 'absolute', left: -1000, top: 0 }}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <View ref={ref} collapsable={false} style={{ width: 446, height: 592, backgroundColor: '#121316' }}>
            <View style={{ width: 300, height: 264 }}>
              {deck.photo && /^deck-[a-f0-9-]+\.(png|jpg|webp)$/.test(deck.photo) ? (
                <Image
                  source={{ uri: new File(Paths.document, deck.photo).uri }}
                  style={StyleSheet.absoluteFill}
                  onDisplay={() => painted.current.add(-1)}
                />
              ) : cover ? (
                <Art
                  card={cover}
                  onDisplay={() => painted.current.add(-1)}
                  full
                  radius={0}
                  style={StyleSheet.absoluteFill}
                />
              ) : (
                <Gradient stops={[deck.tint ?? '#32856e', '#193b37', '#0f1326']} />
              )}
              {!!deck.tint && <Gradient stops={[deck.tint + '66', deck.tint + '00']} />}
              {(deck.pattern === 'Stripes' || deck.pattern === 'Prism') &&
                Array.from({ length: 16 }, (_, i) => (
                  <View
                    key={i}
                    style={{
                      position: 'absolute',
                      top: 0,
                      height: 264,
                      width: deck.pattern === 'Prism' ? 22 : 5,
                      backgroundColor: i % 2 ? '#ffffff26' : '#0000001f',
                      left: i * 20,
                      transform: [{ skewX: deck.pattern === 'Prism' && i % 2 ? '26deg' : '-26deg' }]
                    }}
                  />
                ))}
              <Gradient stops={['#ffffff20', '#00000000', '#000000c0']} />
              <View style={{ position: 'absolute', bottom: 12, alignSelf: 'center' }}>
                <Bamboo wordmark height={16} />
              </View>
              <View
                style={{
                  position: 'absolute',
                  left: 15,
                  top: 160,
                  width: 62,
                  height: 54,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: '#0007',
                  borderColor: '#fff7',
                  borderTopWidth: 1,
                  borderBottomWidth: 1
                }}
              >
                <View
                  style={{
                    position: 'absolute',
                    width: 32,
                    height: 32,
                    borderWidth: 1,
                    borderColor: '#fff9',
                    transform: [{ rotate: '45deg' }]
                  }}
                />
                <Bamboo height={20} />
              </View>
            </View>
            <View style={{ position: 'absolute', left: 300, width: 146, height: 202, backgroundColor: '#112127' }}>
              <Gradient stops={cover?.colors ?? [deck.tint ?? '#314743', '#142329']} />
              <Gradient stops={['#00000060', '#000000ea']} />
              <View
                style={{
                  marginTop: 59,
                  marginHorizontal: 10,
                  height: 132,
                  borderWidth: 1,
                  borderColor: '#fff5',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 10
                }}
              >
                <Bamboo height={28} />
                <T size={9} color="white" numberOfLines={1}>
                  {deck.name.toUpperCase()}
                </T>
              </View>
            </View>
            {cards.slice(0, 5).map((card, i) => (
              <Art
                key={card.id}
                onDisplay={() => painted.current.add(i)}
                card={card}
                radius={0}
                style={{
                  position: 'absolute',
                  left: (i % 3) * 136,
                  top: 264 + Math.floor(i / 3) * 164,
                  width: 136,
                  height: 164
                }}
              />
            ))}
            <View
              style={{
                position: 'absolute',
                left: 272,
                top: 428,
                width: 136,
                height: 164,
                backgroundColor: '#162938',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Bamboo wordmark height={25} />
            </View>
          </View>
        </View>
        {!failed && <GLView msaaSamples={2} style={StyleSheet.absoluteFill} onContextCreate={start} />}
        {!ready && (
          <View style={{ position: 'absolute' }}>
            {failed ? (
              <Art card={open ? cards[0] : cover} style={{ height: 202, width: 146 }} />
            ) : (
              <Bamboo animate height={45} />
            )}
          </View>
        )}
      </View>
    </GestureDetector>
  )
}

export function DeckBox({
  deck,
  onOpen,
  collection,
  finish,
  save
}: {
  deck: Deck
  onOpen: (item: Card) => void
  collection: () => void
  finish: string
  save?: (material: string) => void
}) {
  const [expanded, expand] = useState(false),
    [open, lift] = useState(false),
    [index, select] = useState<number | null>(null),
    [editing, edit] = useState(false)
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const cover = deck.cards.find(c => c.id === deck.avatar) ?? deck.cards[0]
  const cards = cover ? [...deck.cards.filter(i => i !== cover), cover] : []
  const item = index === null ? undefined : cards[index]
  const theme = useColors(),
    tint = deriveTint(cover?.colors ?? [deck.tint ?? '#27443e', '#192124'], {
      mode: theme.bg === '#010101' ? 'dark' : 'light'
    })
  function step(n: number) {
    if (cards.length && index !== null) select((index + cards.length + n) % cards.length)
  }
  function close() {
    select(null)
    expand(false)
    edit(false)
  }
  function browse() {
    if (cards.length) {
      edit(false)
      expand(true)
      select(0)
    }
  }
  const stage = (h: number, expanded = false) => (
    <Stage {...{ deck, cover, cards, open, browse, finish, expanded }} height={h} toggle={() => lift(!open)} />
  )
  const hint = open
    ? cards.length
      ? 'Pull a card up to inspect'
      : 'No visible collectibles'
    : 'Tap to open · Drag to turn'
  const view = <Button primary small label="View cards" icon={ChevronRight} onPress={browse} />
  return (
    <View style={{ borderRadius: 26, overflow: 'hidden', backgroundColor: tint.surface }}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="bloom" cx="50%" cy="42%" rx="56%" ry="56%">
              <Stop offset="0" stopColor={tint.accent} stopOpacity={0.35} />
              <Stop offset="1" stopColor={tint.accent} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#bloom)" />
        </Svg>
      </View>
      {/* Keep the textured GL surface alive underneath the inspector. */}
      {/* Leave room for the default three deck rows and the New deck action above the tab bar. */}
      {stage(Math.max(212, Math.min(276, height - insets.top - insets.bottom - 562)))}
      <View style={{ position: 'absolute', right: 7, top: 7 }}>
        <IconButton icon={Maximize2} label="Expand deck box" onPress={() => expand(true)} />
      </View>
      <View style={[spread, { paddingHorizontal: 15, paddingBottom: 16 }]}>
        <View style={{ flex: 1, gap: 4 }}>
          <T numberOfLines={1} size={19} color={tint.foreground} weight="heavy">
            {deck.name}
          </T>
          <View style={[row, { gap: 4 }]}>
            <Rotate3D size={14} color={tint.mutedForeground} />
            <T size={12} color={tint.mutedForeground} style={{ flexShrink: 1 }}>
              {hint}
            </T>
          </View>
        </View>
        {open && cards.length ? (
          view
        ) : (
          <Button small label={save ? 'Collection' : 'End preview'} icon={ArrowUpRight} onPress={collection} />
        )}
      </View>
      <Modal
        visible={expanded}
        presentationStyle="overFullScreen"
        animationType="fade"
        onRequestClose={() => (item ? select(null) : close())}
      >
        <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#060809' }}>
          <View
            style={{
              flex: 1,
              paddingHorizontal: 14,
              paddingTop: insets.top + 12,
              paddingBottom: insets.bottom + 12,
              gap: 10
            }}
          >
            <Gradient stops={[(item?.colors[0] ?? tint.accent).slice(0, 7) + '52', '#08090c']} />
            <View style={spread}>
              {item ? (
                <IconButton icon={ArrowLeft} label="Back to box" onPress={() => select(null)} />
              ) : save ? (
                <IconButton icon={SwatchBook} label="Deck finish" onPress={() => edit(!editing)} />
              ) : (
                <View style={{ width: 38 }} />
              )}
              <T color="white" weight="bold" size={18} numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
                {deck.name}
              </T>
              <IconButton icon={X} label="Close inspection" onPress={close} />
            </View>
            {save && editing && !item && <Pills labels={['Matte', 'Gloss', 'Metallic']} value={finish} choose={save} />}
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'stretch' }}>
              {item ? (
                <View
                  style={{
                    width: Math.min(width - 28, (height - 240) * Math.max(0.78, Math.min(1.3, item.shape ?? 1))),
                    alignSelf: 'center'
                  }}
                >
                  <Inspect key={item.id} card={item} next={() => step(1)} />
                </View>
              ) : (
                stage(Math.min(width * 1.24, height - (editing ? 265 : 210), 840), true)
              )}
            </View>
            {item && index !== null ? (
              <View style={spread}>
                <IconButton
                  icon={ChevronLeft}
                  label="Previous collectible"
                  disabled={cards.length === 1}
                  onPress={() => step(-1)}
                />
                <Pressable
                  onPress={() => {
                    close()
                    onOpen(item)
                  }}
                  style={{ flex: 1, alignItems: 'center', gap: 4 }}
                >
                  <T weight="bold" color="white" numberOfLines={1}>
                    {item.name} ↗
                  </T>
                  <T color="#bbb" size={12}>
                    {index + 1} of {cards.length} · Tap to flip · Pinch to zoom
                  </T>
                </Pressable>
                <IconButton
                  icon={ChevronRight}
                  label="Next collectible"
                  disabled={cards.length === 1}
                  onPress={() => step(1)}
                />
              </View>
            ) : (
              <View style={[row, { justifyContent: 'center', minHeight: 50 }]}>
                <T size={13} color="#eee">
                  {hint}
                </T>
                {open && cards.length ? view : null}
              </View>
            )}
          </View>
        </GestureHandlerRootView>
      </Modal>
    </View>
  )
}

export function DeckRow({
  deck,
  selected,
  change,
  preview,
  hidden
}: {
  deck: Deck
  selected: boolean
  change: () => void
  preview?: () => void
  hidden: boolean
}) {
  const c = useColors(),
    n = deck.cards.length,
    sets = groupCards(deck.cards).length
  const amount = deck.summary
  return (
    <View style={[row, { padding: 12, borderRadius: 20, backgroundColor: selected ? c.raised : c.surface }]}>
      <Pressable
        accessibilityRole={preview && !selected ? 'button' : undefined}
        accessibilityLabel={selected ? deck.name + ', active deck' : 'Preview ' + deck.name}
        disabled={selected || !preview}
        onPress={preview}
        style={({ pressed }) => [row, { flex: 1, minHeight: 44, opacity: pressed ? 0.65 : 1 }]}
      >
        <View>
          <Art
            card={deck.cards.find(i => i.id === deck.avatar) ?? deck.cards[0]}
            radius={22}
            style={{ width: 42, height: 42 }}
          />
          {selected && (
            <View
              style={{
                position: 'absolute',
                bottom: -3,
                right: -4,
                borderRadius: 12,
                width: 22,
                height: 22,
                borderWidth: 2,
                borderColor: c.raised,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#5fe493'
              }}
            >
              <Check size={13} strokeWidth={3} color="#010101" />
            </View>
          )}
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <T weight="heavy" numberOfLines={1} size={16}>
            {deck.pinned ? '★ ' : ''}
            {deck.name}
          </T>
          {!!deck.network && (
            <T size={12} color={c.muted}>
              {deck.network === 'main' ? 'Mainnet' : 'Testnet'}
              {deck.locked && !selected
                ? ' · Locked'
                : deck.sats !== undefined && !hidden
                  ? ' · ' + deck.sats.toLocaleString() + ' sats'
                  : ''}
            </T>
          )}
          <View style={[row, { gap: 5 }]}>
            {!!amount?.progress && (
              <Svg width={13} height={13}>
                <Circle cx={6.5} cy={6.5} r={5} stroke={c.line} strokeWidth={2} />
                <Circle
                  cx={6.5}
                  cy={6.5}
                  r={5}
                  stroke={c.green}
                  strokeWidth={2}
                  strokeDasharray={[31.42 * amount.progress, 32]}
                  rotation={-90}
                  origin="6.5,6.5"
                />
              </Svg>
            )}
            <T size={12} color={c.muted} numberOfLines={1}>
              {!selected && !deck.at && !amount
                ? deck.locked
                  ? 'Unlock to view'
                  : 'Switch to load'
                : n + ' collectible' + (n === 1 ? '' : 's') + ' · ' + sets + ' set' + (sets === 1 ? '' : 's')}
            </T>
          </View>
          {amount && (
            <View style={[row, { gap: 6, flexWrap: 'wrap' }]}>
              <T size={12} weight="bold">
                {hidden ? '••••' : amount.value}
              </T>
              {!hidden && (
                <T size={12} color={amount.change < 0 ? '#de6464' : c.green}>
                  {(amount.change >= 0 ? '+' : '') + (amount.change * 100).toFixed(1) + '%'}
                </T>
              )}
            </View>
          )}
        </View>
      </Pressable>
      {selected ? (
        <T color={c.green} size={13} weight="bold" style={{ paddingHorizontal: 8 }}>
          Active
        </T>
      ) : (
        <Button
          small
          primary
          label="Switch"
          accessibilityLabel={'Switch to ' + deck.name}
          onPress={change}
          style={{ minHeight: 44 }}
        />
      )}
    </View>
  )
}

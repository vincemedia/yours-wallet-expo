import React, { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import { Image } from 'expo-image'
import { PackageOpen } from 'lucide-react-native'
import Svg, { Polyline } from 'react-native-svg'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming
} from 'react-native-reanimated'
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets'
import type { Card } from './model'
import { Art, Button, Gradient, T } from './UI'
import { Bamboo } from './Bamboo'

const height = 312,
  width = 214,
  seal = 40
const edge = Array.from({ length: 73 }, (_, i) =>
  [(i * width) / 72, 3 + Math.sin(i * 2.7) * 1.5 + Math.cos(i * 0.51)].join(',')
).join(' ')

export function Foil() {
  return (
    <View style={styles.foil}>
      <Gradient horizontal stops={['#101014', '#383a42', '#181a22', '#35383f', '#0f1117']} />
      {[0, 1].map(n => (
        <View key={n} style={[styles.crimp, { [n ? 'bottom' : 'top']: 0 }]} />
      ))}
      <View style={{ alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%' }}>
        <Bamboo height={22} ink="#6cf5a3" />
      </View>
      <Gradient stops={['#c4fffe1c', '#f0b4ff05', '#ffffff00', '#76ffc61e']} />
    </View>
  )
}

// Keep both pieces in the same coordinate system so the original print and
// the torn edges meet exactly, even when the artwork has transparent margins.
function Piece({ artwork, strip = false }: { artwork?: number; strip?: boolean }) {
  return (
    <>
      <View style={{ width, height, position: 'absolute', top: strip ? 0 : -seal }}>
        {artwork ? <Image source={artwork} style={StyleSheet.absoluteFill} contentFit="contain" /> : <Foil />}
      </View>
      <View style={{ position: 'absolute', width, height: 6, [strip ? 'bottom' : 'top']: -3 }}>
        <Svg width={width} height={6}>
          <Polyline points={edge} stroke="#d4d8e0" strokeWidth={2} fill="none" />
        </Svg>
      </View>
    </>
  )
}

export function Tear({ open, artwork, preview }: { open: () => void; artwork?: number; preview?: Card }) {
  const reduced = useReducedMotion()
  const dx = useSharedValue(0)
  const opening = useSharedValue(0)
  const committed = useSharedValue(false)
  useEffect(
    () => () => {
      cancelAnimation(opening)
      cancelAnimation(dx)
    },
    [opening, dx]
  )
  const start = (side: number) => {
    'worklet'
    if (committed.get()) return
    committed.set(true)
    dx.set(withTiming(side * width * 1.35, { duration: 350, easing: Easing.in(Easing.quad) }))
    opening.set(
      withTiming(1, { duration: reduced ? 0 : 780, easing: Easing.inOut(Easing.cubic) }, finished => {
        if (finished) scheduleOnRN(open)
      })
    )
  }
  const tear = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .failOffsetY([-15, 15])
    .onUpdate(e => {
      if (!committed.get() && !reduced) dx.set(Math.max(-width, Math.min(width, e.translationX)))
    })
    .onFinalize((e, ok) => {
      if (committed.get()) return
      if (ok && Math.abs(e.translationX) > width * 0.4) start(e.translationX < 0 ? -1 : 1)
      else dx.set(withSpring(0, { damping: 17 }))
    })
  const tab = useAnimatedStyle(() => ({
    transform: [
      { translateX: dx.get() * 0.86 },
      { translateY: -Math.abs(dx.get()) * 0.31 },
      { rotate: dx.get() * 0.106 + 'deg' }
    ],
    opacity: 1 - Math.min(1, opening.get() * 2.6)
  }))
  const sleeve = useAnimatedStyle(() => {
    const t = opening.get()
    return {
      transform: [{ translateY: interpolate(t, [0, 0.15, 1], [0, 2, height]) }, { rotate: 6 * t + 'deg' }],
      opacity: interpolate(t, [0, 0.6, 1], [1, 1, 0])
    }
  })
  const reveal = useAnimatedStyle(() => {
    const t = opening.get()
    return { opacity: Math.min(1, t * 5), transform: [{ translateY: (1 - t) * 30 }, { scale: 0.87 + 0.13 * t }] }
  })
  return (
    <>
      <GestureDetector gesture={tear}>
        <View collapsable={false} style={{ width, height, alignSelf: 'center', marginVertical: 32 }}>
          <Animated.View
            style={[StyleSheet.absoluteFill, reveal]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {preview ? <Art card={preview} fit="contain" style={{ flex: 1 }} /> : <Foil />}
          </Animated.View>
          <Animated.View style={[styles.piece, { top: seal, bottom: 0 }, sleeve]}>
            <Piece artwork={artwork} />
          </Animated.View>
          <Animated.View
            style={[styles.piece, { top: 0, height: seal, alignItems: 'center', justifyContent: 'center' }, tab]}
          >
            <Piece artwork={artwork} strip />
            <View style={{ borderRadius: 13, backgroundColor: '#010101bc', paddingHorizontal: 13, paddingVertical: 4 }}>
              <T size={12} color="#fff" weight="bold">
                ← TEAR HERE →
              </T>
            </View>
          </Animated.View>
        </View>
      </GestureDetector>
      <Button label="Open pack" icon={PackageOpen} primary onPress={() => scheduleOnUI(start, 1)} />
    </>
  )
}

const giftHeight = 195
export function GiftWrap({ card, seal }: { card: Card; seal: (value: boolean) => void }) {
  const reduced = useReducedMotion()
  const progress = useSharedValue(reduced ? 1 : 0)
  useEffect(() => {
    if (reduced) seal(true)
    else
      progress.set(
        withDelay(
          320,
          withTiming(1, { duration: 1380, easing: Easing.inOut(Easing.quad) }, done => {
            if (done) scheduleOnRN(seal, true)
          })
        )
      )
    return () => cancelAnimation(progress)
  }, [progress, reduced, seal])
  const front = useAnimatedStyle(() => {
    const t = Math.max(0, (progress.get() - 0.6) / 0.4)
    return { transform: [{ perspective: 700 }, { rotateY: (t - 1) * 180 + 'deg' }], opacity: t >= 0.5 ? 1 : 0 }
  })
  const back = useAnimatedStyle(() => {
    const t = Math.max(0, (progress.get() - 0.6) / 0.4)
    return { transform: [{ perspective: 700 }, { rotateY: t * 180 + 'deg' }], opacity: t < 0.5 ? 1 : 0 }
  })
  const wrap = useAnimatedStyle(() => ({ height: Math.min(1, progress.get() / 0.56) * giftHeight }))
  const slider = useAnimatedStyle(() => ({
    bottom: Math.min(1, progress.get() / 0.56) * giftHeight - 5,
    opacity: progress.get() > 0.56 ? 0 : 1
  }))
  return (
    <View
      accessible
      accessibilityLabel="Sealed gift preview"
      style={{ height: giftHeight, width: 142, alignSelf: 'center' }}
    >
      <Animated.View style={[StyleSheet.absoluteFill, back]}>
        <Art card={card} style={{ flex: 1, margin: 6 }} fit="contain" />
        <Animated.View style={[styles.piece, { width: '100%', bottom: 0 }, wrap]}>
          <View style={{ height: giftHeight, width: '100%', position: 'absolute', bottom: 0 }}>
            <Foil />
            <View
              style={{
                position: 'absolute',
                alignSelf: 'center',
                height: '100%',
                width: 13,
                backgroundColor: '#15151a',
                borderLeftColor: '#aaa',
                borderLeftWidth: 1
              }}
            >
              <Gradient horizontal stops={['#12151a', '#666872', '#20222a']} />
            </View>
          </View>
        </Animated.View>
        <Animated.View
          style={[
            {
              position: 'absolute',
              width: 26,
              height: 9,
              borderRadius: 3,
              alignSelf: 'center',
              backgroundColor: '#62ffa0'
            },
            slider
          ]}
        />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, front]}>
        <Foil />
        <View style={{ position: 'absolute', bottom: 29, alignSelf: 'center' }}>
          <Bamboo height={14} wordmark />
        </View>
      </Animated.View>
    </View>
  )
}
const styles = StyleSheet.create({
  foil: { width: '100%', height: '100%', borderRadius: 5, borderWidth: 1, borderColor: '#85868a', overflow: 'hidden' },
  crimp: {
    position: 'absolute',
    height: '7%',
    width: '100%',
    backgroundColor: '#ffffff21',
    borderBottomWidth: 1,
    borderTopWidth: 1,
    borderColor: '#ffffff20'
  },
  piece: { position: 'absolute', width, overflow: 'hidden', borderRadius: 4 }
})

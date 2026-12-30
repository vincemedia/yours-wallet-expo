import React, { useEffect } from 'react'
import Svg, { Defs, LinearGradient, Mask, Path, Stop } from 'react-native-svg'
import Animated, {
  cancelAnimation, Easing, interpolate, useAnimatedProps, useReducedMotion, useSharedValue, withRepeat, withTiming,
  type SharedValue
} from 'react-native-reanimated'
import { MARK_GROWTH } from '@/assets/yours/logo-growth'
import { LOGO_VIEWBOX, MARK_PATHS, MARK_VIEWBOX, WORDMARK_PATH } from '@/assets/yours/logo-paths'

const AnimatedPath = Animated.createAnimatedComponent(Path)
const gradients = [
  [6.8, 160.9, 84.5, 222.3],
  [20.5, 141.4, 84.2, 146.8],
  [129.2, 34.6, 90.9, 93.7],
  [52.9, 67.9, 70.2, 18.6]
]
const order = [0, 1, 3, 2]

function Shoot({ index, progress }: { index: number; progress: SharedValue<number> }) {
  const grow = order[index] * 0.085
  const back = 0.58 + (3 - order[index]) * 0.07
  const props = useAnimatedProps(() => ({
    strokeDashoffset: interpolate(progress.value % 1, [grow, grow + 0.19, back, back + 0.15], [300, 0, 0, 300], 'clamp')
  }))
  const shoot = MARK_GROWTH[index]
  return (
    <AnimatedPath d={shoot.d} strokeWidth={shoot.width} stroke="white" fill="none" strokeLinejoin="round"
      strokeDasharray={[300, 300]} animatedProps={props} />
  )
}

export function Bamboo({ height = 90, animate = false, wordmark = false, ink = '#fff' }) {
  const reduced = useReducedMotion()
  const progress = useSharedValue(0.5)
  const moving = animate && !reduced
  useEffect(() => {
    if (!moving) return
    // Begin with the full native splash mark, then retract and grow.
    progress.value = 0.5
    progress.value = withRepeat(withTiming(1.5, { duration: 3400, easing: Easing.linear }), -1)
    return () => cancelAnimation(progress)
  }, [moving, progress])
  return (
    <Svg height={height} width={height * (wordmark ? 577 : 148) / 215} viewBox={wordmark ? LOGO_VIEWBOX : MARK_VIEWBOX}>
      <Defs>
        {gradients.map(([x1, y1, x2, y2], i) => (
          <LinearGradient id={'leaf' + i} key={i} gradientUnits="userSpaceOnUse" {...{ x1, y1, x2, y2 }}>
            <Stop offset="0" stopColor={i === 1 ? '#A1FF8B' : '#109464'} />
            <Stop offset={i === 2 ? 0.33 : 0.51} stopColor="#5FE493" />
            <Stop offset={i === 2 ? 0.6 : 0.51} stopColor={i === 2 ? "#A1FF8B" : "#5FE493"} />
            <Stop offset="1" stopColor={i === 2 ? '#1A9E6A' : i === 1 ? '#109464' : '#A1FF8B'} />
          </LinearGradient>
        ))}
        {moving && MARK_GROWTH.map((_, i) => (
          <Mask key={i} id={'shoot' + i} x="-40" y="-40" width="230" height="300" maskUnits="userSpaceOnUse">
            <Shoot index={i} progress={progress} />
          </Mask>
        ))}
      </Defs>
      {MARK_PATHS.map((d, i) => (
        <Path key={i} d={d} fill={'url(#leaf' + i + ')'} mask={moving ? 'url(#shoot' + i + ')' : undefined} />
      ))}
      {wordmark && <Path d={WORDMARK_PATH} fill={ink} />}
    </Svg>
  )
}

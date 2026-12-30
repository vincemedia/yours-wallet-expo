import React, { useMemo, useState } from 'react'
import { View } from 'react-native'
import Svg, { Circle, Defs, Line, LinearGradient, Polygon, Polyline, Stop } from 'react-native-svg'
import { ChevronLeft, ChevronRight } from 'lucide-react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { overWindow } from '@/showcase/lib/portfolio'
import { Pills } from './Browse'
import { IconButton, T, bsv, usd, spread, useColors } from './UI'
import { dayAt, historyPoints } from './history'

type HistoryProps = { series: number[]; unit?: 'price' | 'usd' | 'bsv'; label: string }
function format(n: number, unit: HistoryProps['unit']) {
  if (unit === 'bsv') return bsv(n)
  return unit === 'price' && n < 1
    ? '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 8 })
    : usd(n)
}
export function Trend({ series, label, unit = 'usd' }: HistoryProps) {
  const c = useColors()
  const [window, change] = useState('30D')
  const [age, pick] = useState(0)
  const [width, measure] = useState(300)
  const values = useMemo(() => series.slice(-parseInt(window)), [series, window])
  const points = useMemo(() => historyPoints(values, width), [values, width])
  const line = useMemo(() => points.map(p => p.x + ',' + p.y).join(' '), [points])
  if (!values.length) return <T color={c.muted}>No history yet</T>
  const end = values.length - 1
  const days = Math.min(age, end)
  const index = end - days
  const marker = points[index]
  const move = (x: number) => pick(end - dayAt(x - 6, width - 12, values.length))
  const gesture = Gesture.Race(
    Gesture.Pan()
      .activeOffsetX([-4, 4])
      .failOffsetY([-10, 10])
      .runOnJS(true)
      .onUpdate(e => move(e.x)),
    Gesture.Tap()
      .runOnJS(true)
      .onEnd((e, ok) => {
        if (ok) move(e.x)
      })
  )
  const delta = overWindow(values)
  const ink = delta >= 0 ? c.green : '#ff847f'
  const periods = ['7D', '30D', '90D', '365D'].filter(d => parseInt(d) <= series.length)
  const day = days === 0 ? 'Today' : days === 1 ? 'Yesterday' : days + ' days ago'
  const value = format(values[index], unit)
  return (
    <View style={{ gap: 7 }}>
      <View style={spread}>
        <T color={ink} size={14} weight="bold">
          {values[0] === 0 && values[end] !== 0
            ? 'From zero'
            : (delta >= 0 ? '+' : '') + (delta * 100).toFixed(1) + '%'}
        </T>
        <View style={{ flexShrink: 1 }}>
          <Pills
            labels={periods}
            value={window}
            choose={v => {
              change(v)
              pick(0)
            }}
          />
        </View>
      </View>
      <GestureDetector gesture={gesture}>
        <View
          collapsable={false}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityHint="Drag across the chart or adjust one day at a time"
          accessibilityValue={{ min: 0, max: end, now: index, text: day + ', ' + value }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={({ nativeEvent }) =>
            pick(Math.max(0, Math.min(end, days + (nativeEvent.actionName === 'increment' ? -1 : 1))))
          }
          onLayout={e => measure(Math.max(13, e.nativeEvent.layout.width))}
        >
          <Svg height={100} width="100%" pointerEvents="none">
            <Defs>
              <LinearGradient id="depth" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0" stopColor={ink} stopOpacity={0.28} />
                <Stop offset="1" stopColor={ink} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Polygon points={'6,100 ' + line + ' ' + (width - 6) + ',100'} fill="url(#depth)" />
            <Polyline points={line} fill="none" stroke={ink} strokeWidth={2.2} strokeLinejoin="round" />
            <Line x1={marker.x} x2={marker.x} y1={1} y2={98} stroke={c.text} opacity={0.6} strokeDasharray="3,4" />
            <Circle cx={marker.x} cy={marker.y} r={5} fill={ink} stroke={c.bg} strokeWidth={2} />
          </Svg>
        </View>
      </GestureDetector>
      <View style={spread}>
        <IconButton label="Previous day" icon={ChevronLeft} disabled={index === 0} onPress={() => pick(days + 1)} />
        <View style={{ alignItems: 'center', flex: 1 }}>
          <T weight="heavy" size={18} numberOfLines={1} adjustsFontSizeToFit>
            {value}
          </T>
          <T size={12} color={c.muted}>
            {day}
          </T>
        </View>
        <IconButton label="Next day" icon={ChevronRight} disabled={!days} onPress={() => pick(days - 1)} />
      </View>
    </View>
  )
}

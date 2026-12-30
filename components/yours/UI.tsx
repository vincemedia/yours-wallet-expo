import React, { createContext, useContext, type ReactNode } from 'react'
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type TextProps,
  type ViewStyle
} from 'react-native'
import { Image } from 'expo-image'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { ChevronRight, type LucideIcon } from 'lucide-react-native'
import { CollectibleImage } from '@/components/wallet/collectibles/CollectibleImage'
import { art } from '@/showcase/art'
import { Bamboo } from './Bamboo'
import type { Card } from './model'

export const dark = {
  bg: '#010101',
  surface: '#0c0d10',
  raised: '#17191e',
  text: '#fafafa',
  muted: '#98a2b3',
  accent: '#14281f',
  green: '#5fe493',
  line: '#ffffff15'
}
export const light = {
  bg: '#f1f3f1',
  surface: '#e7eae8',
  raised: '#ffffff',
  text: '#0a0c0b',
  muted: '#5f6b66',
  accent: '#d3efde',
  green: '#06734a',
  line: '#0a0c0b16'
}
export const Palette = createContext(dark)
export const useColors = () => useContext(Palette)
export const row: ViewStyle = { flexDirection: 'row', alignItems: 'center', gap: 9 }
export const spread: ViewStyle = { ...row, justifyContent: 'space-between' }
export const font = { normal: 'Outfit', bold: 'OutfitSemi', heavy: 'OutfitExtra' }
export const usd = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' })
export const bsv = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 8 }) + ' BSV'
export function T({
  size = 15,
  weight = 'normal',
  color,
  style,
  ...rest
}: TextProps & { size?: number; weight?: keyof typeof font; color?: string }) {
  const c = useColors()
  return <Text {...rest} style={[{ fontSize: size, fontFamily: font[weight], color: color ?? c.text }, style]} />
}
export function Small({ children }: { children: ReactNode }) {
  const c = useColors()
  return (
    <T size={11} color={c.muted} weight="bold" style={{ textTransform: 'uppercase', letterSpacing: 1 }}>
      {children}
    </T>
  )
}
export function Gradient({
  stops = ['#a1ff8b', '#5fe493', '#34d399'],
  horizontal = false
}: {
  stops?: string[]
  horizontal?: boolean
}) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="wash" x1="0%" y1="0%" x2={horizontal ? '100%' : '30%'} y2={horizontal ? '0%' : '100%'}>
            {stops.map((s, i) => (
              <Stop
                key={i}
                offset={i / Math.max(1, stops.length - 1)}
                stopColor={s.slice(0, 7)}
                stopOpacity={s.length === 9 ? parseInt(s.slice(7), 16) / 255 : 1}
              />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#wash)" />
      </Svg>
    </View>
  )
}
export function Art({
  card,
  style,
  full = false,
  radius = 12,
  onDisplay,
  fit = 'cover'
}: {
  card?: Card
  style?: StyleProp<ViewStyle>
  full?: boolean
  radius?: number
  onDisplay?: () => void
  fit?: 'cover' | 'contain'
}) {
  const c = useColors()
  const uri = card?.extension?.picture ?? card?.market?.picture
  const src = uri ? { uri } : card && art[(full ? card.image : card.thumb) ?? '']
  return (
    <View
      style={[
        {
          overflow: 'hidden',
          borderRadius: radius,
          backgroundColor: c.surface,
          alignItems: 'center',
          justifyContent: 'center'
        },
        style
      ]}
    >
      {card?.live ? (
        <CollectibleImage
          item={card.live.holding}
          chain={card.live.chain}
          radius={radius}
          style={StyleSheet.absoluteFill}
        />
      ) : src ? (
        <Image
          source={src}
          style={StyleSheet.absoluteFill}
          contentFit={fit}
          cachePolicy={card?.extension ? 'memory' : card?.market ? 'disk' : 'memory-disk'}
          onDisplay={onDisplay}
          transition={onDisplay ? 0 : 130}
          accessibilityLabel={card?.name}
        />
      ) : (
        <Bamboo height={22} />
      )}
    </View>
  )
}
export function Button({
  label,
  accessibilityLabel,
  hitSlop,
  icon: Icon,
  onPress,
  primary = false,
  small = false,
  disabled = false,
  style
}: {
  label: string
  accessibilityLabel?: string
  hitSlop?: number
  icon?: LucideIcon
  onPress: () => void
  primary?: boolean
  small?: boolean
  disabled?: boolean
  style?: StyleProp<ViewStyle>
}) {
  const c = useColors(),
    ink = primary ? '#010101' : c.text
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={hitSlop}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        row,
        {
          overflow: 'hidden',
          borderRadius: small ? 22 : 17,
          justifyContent: 'center',
          paddingHorizontal: small ? 13 : 15,
          minHeight: small ? 44 : 50,
          backgroundColor: c.raised,
          opacity: disabled ? 0.42 : pressed ? 0.7 : 1
        },
        style
      ]}
    >
      {primary && <Gradient horizontal />}
      {Icon && <Icon size={small ? 16 : 19} color={ink} />}
      <T size={small ? 13 : 15} style={{ flexShrink: 1, textAlign: 'center' }} weight="bold" color={ink}>
        {label}
      </T>
    </Pressable>
  )
}
export function IconButton({
  icon: Icon,
  label,
  onPress,
  selected = false,
  disabled = false
}: {
  icon: LucideIcon
  label: string
  onPress: () => void
  selected?: boolean
  disabled?: boolean
}) {
  const c = useColors()
  return (
    <Pressable
      hitSlop={3}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        height: 40,
        width: 40,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: selected ? c.accent : c.raised,
        opacity: disabled ? 0.35 : pressed ? 0.65 : 1,
        borderRadius: 20
      })}
    >
      <Icon size={18} color={selected ? c.green : c.text} />
    </Pressable>
  )
}
export function Row({
  title,
  detail,
  icon: Icon,
  art: picture,
  amount,
  onPress
}: {
  title: string
  detail?: string
  icon?: LucideIcon
  art?: Card
  amount?: string
  onPress?: () => void
}) {
  const c = useColors()
  const { fontScale, width } = useWindowDimensions()
  const stacked = fontScale > 1.2 || width < 360
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [
        row,
        { padding: 12, borderRadius: 18, backgroundColor: c.raised, opacity: pressed ? 0.7 : 1 }
      ]}
    >
      {picture ? (
        <Art card={picture} style={{ width: 44, height: 44 }} />
      ) : Icon ? (
        <View style={{ backgroundColor: c.surface, padding: 10, borderRadius: 14 }}>
          <Icon size={18} color={c.text} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <T numberOfLines={stacked ? undefined : 2} weight="bold">
          {title}
        </T>
        {detail && (
          <T size={12} color={c.muted} numberOfLines={stacked ? undefined : 2}>
            {detail}
          </T>
        )}
        {stacked && !!amount && (
          <T weight="bold" size={13}>
            {amount}
          </T>
        )}
      </View>
      {!stacked && amount && (
        <T weight="bold" size={13} style={{ maxWidth: '45%' }}>
          {amount}
        </T>
      )}
      {onPress && <ChevronRight size={16} color={c.muted} />}
    </Pressable>
  )
}

import React from 'react'
import { I18nManager, Pressable, Text, View } from 'react-native'
import { ArrowLeft, ArrowRight } from 'lucide-react-native'
import { useTheme } from '@bsv/expo-wallet-toolbox/core/theme/ThemeContext'
import { typography } from '@bsv/expo-wallet-toolbox/core/theme/tokens'
import { networkName } from './network'

export function RecoveryHeader({
  back,
  label = 'Back',
  disabled,
  network,
  deck
}: {
  back: () => void
  label?: string
  disabled?: boolean
  network: string
  deck?: string
}) {
  const { colors } = useTheme()
  const Arrow = I18nManager.isRTL ? ArrowRight : ArrowLeft
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingHorizontal: 18 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        onPress={back}
        disabled={disabled}
        style={({ pressed }) => ({
          width: 44,
          height: 44,
          borderRadius: 22,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.surfaceRaised,
          opacity: disabled || pressed ? 0.5 : 1
        })}
      >
        <Arrow size={19} color={colors.textPrimary} />
      </Pressable>
      <View style={{ flex: 1 }}>
        {!!deck && <Text style={[typography.headline, { color: colors.textPrimary }]} numberOfLines={2}>{deck}</Text>}
      </View>
      <View style={{ borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.surfaceRaised }}>
        <Text style={[typography.footnote, { color: colors.accent }]}>{networkName(network)}</Text>
      </View>
    </View>
  )
}

import React from 'react'
import { ScrollView } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTheme } from '@bsv/expo-wallet-toolbox/core/theme/ThemeContext'
import { WalletTabHeader } from '@/components/wallet/WalletTabHeader'
import { DeviceSecurity } from '@/components/yours/DeviceSecurity'
import { Palette, dark, light } from '@/components/yours/UI'

export default function Security() {
  const { isDark } = useTheme()
  return (
    <Palette.Provider value={isDark ? dark : light}>
      <SafeAreaView style={{ flex: 1 }}>
        <WalletTabHeader title="Device security" />
        <ScrollView contentContainerStyle={{ padding: 18, gap: 14 }}>
          <DeviceSecurity />
        </ScrollView>
      </SafeAreaView>
    </Palette.Provider>
  )
}

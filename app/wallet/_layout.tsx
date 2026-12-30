import React from 'react'
import { Stack } from 'expo-router'
import { useTheme } from '@bsv/expo-wallet-toolbox/core/theme/ThemeContext'

// These are details opened from Yours. Each screen supplies its own header.
// Avoid inserting an extra Activity screen when opening a deep link.
export default function WalletDetails() {
  const { colors } = useTheme()
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvasBase } }} />
}

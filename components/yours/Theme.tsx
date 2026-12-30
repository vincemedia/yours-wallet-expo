import React, { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useColorScheme } from 'react-native'
import * as SystemUI from 'expo-system-ui'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { ThemeContext, darkColors, lightColors, type ThemeMode } from '@bsv/expo-wallet-toolbox/core/theme/ThemeContext'
import { Palette, dark, light } from './UI'

export function YoursTheme({ children }: { children: ReactNode }) {
  const [mode, set] = useState<ThemeMode>('dark')
  const scheme = useColorScheme()
  const isDark = mode === 'system' ? scheme === 'dark' : mode === 'dark'
  useEffect(() => {
    void AsyncStorage.getItem('yours:appearance')
      .then(saved => {
        if (saved === 'light' || saved === 'dark' || saved === 'system') set(saved)
      })
      .catch(() => {})
  }, [])
  const value = useMemo(() => {
    const c = isDark ? dark : light,
      base = isDark ? darkColors : lightColors
    return {
      mode,
      isDark,
      setThemeMode: (next: ThemeMode) => {
        set(next)
        void AsyncStorage.setItem('yours:appearance', next).catch(() => {})
      },
      colors: {
        ...base,
        background: c.bg,
        backgroundSecondary: c.surface,
        backgroundTertiary: c.raised,
        backgroundElevated: c.raised,
        surfaceRaised: c.raised,
        surfaceRaisedPressed: c.accent,
        surfaceRaisedBorder: c.line,
        surfaceSunken: c.surface,
        surfaceSunkenBorder: c.line,
        surfaceRowExpanded: c.surface,
        sheetBase: c.surface,
        sheetTop: c.surface,
        fillSecondary: c.raised,
        fillTertiary: c.line,
        textTertiary: c.muted,
        chromeSolid: c.surface,
        chromeField: c.raised,
        sheetBackground: c.surface,
        separator: c.line,
        canvasBase: c.bg,
        canvasTop: c.surface,
        textPrimary: c.text,
        textSecondary: c.muted,
        accent: c.green,
        primary: c.green,
        buttonBackground: c.green,
        buttonText: c.bg,
        textOnAccent: c.bg
      }
    }
  }, [mode, isDark])
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(value.colors.background).catch(() => {})
  }, [value])
  return (
    <ThemeContext.Provider value={value}>
      <Palette.Provider value={isDark ? dark : light}>{children}</Palette.Provider>
    </ThemeContext.Provider>
  )
}

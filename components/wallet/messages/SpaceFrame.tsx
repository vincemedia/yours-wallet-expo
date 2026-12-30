/**
 * The frame and fields shared by the workspace and channel screens: the wallet's screen header
 * on the wallet background, a keyboard-aware scroll, a labelled text field, and a pinned button.
 */
import React, { useCallback, useRef, useState } from 'react'
import { useFocusEffect } from 'expo-router'
import { ActivityIndicator, InteractionManager, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from '@bsv/expo-wallet-toolbox/core/theme/ThemeContext'
import { radii, spacing, typography } from '@bsv/expo-wallet-toolbox/core/theme/tokens'
import { useTranslation } from 'react-i18next'
import { EmptyState } from '@/components/art/EmptyState'
import { ChatArt } from '@/components/art/ChatArt'
import { useMessages } from './messagesStore'
import { WalletScreenHeader } from '@/components/wallet/WalletScreenHeader'

/**
 * The keyboard lifts the footer: iOS pads; Android pads too from 15 on (edge to edge, where
 * adjustResize no longer resizes the window), and earlier versions resize the window themselves.
 */
export const KEYBOARD_PADS = Platform.OS === 'ios' || (Platform.OS === 'android' && Number(Platform.Version) >= 35)

/**
 * A ref for the screen's first field, focused once the screen has finished arriving (autoFocus alone
 * can be lost to the entering transition on Android), so the keyboard is up with the cursor in it.
 */
export function useAutoFocus(enabled = true) {
  const ref = useRef<TextInput>(null)
  useFocusEffect(
    useCallback(() => {
      if (!enabled) return undefined
      let timer: ReturnType<typeof setTimeout> | undefined
      const task = InteractionManager.runAfterInteractions(() => {
        timer = setTimeout(() => ref.current?.focus(), 120)
      })
      return () => {
        task.cancel()
        if (timer) clearTimeout(timer)
      }
    }, [enabled])
  )
  return ref
}

export function Frame({ title, trailing, onBack, footer, scroll = true, children }: { title: string; trailing?: React.ReactNode; onBack?: () => void; footer?: React.ReactNode; scroll?: boolean; children: React.ReactNode }) {
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <KeyboardAvoidingView style={{ flex: 1, paddingTop: insets.top, backgroundColor: colors.canvasBase }} behavior={KEYBOARD_PADS ? 'padding' : undefined}>
      <WalletScreenHeader title={title} trailing={trailing} onBack={onBack} />
      {scroll ? (
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: footer ? spacing.lg : spacing.xl + insets.bottom, gap: spacing.lg, flexGrow: 1 }} keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets={false} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      ) : (
        <View style={{ flex: 1 }}>{children}</View>
      )}
      {footer ? <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: Math.max(insets.bottom, spacing.md) }}>{footer}</View> : null}
    </KeyboardAvoidingView>
  )
}

export function Field({ label, hint, inputRef, ...props }: TextInputProps & { label: string; hint?: string; inputRef?: React.Ref<TextInput> }) {
  const { colors } = useTheme()
  const [focused, setFocused] = useState(false)
  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={[typography.subhead, { color: focused ? colors.accent : colors.textPrimary, marginHorizontal: spacing.xs }]}>{label}</Text>
      <TextInput
        ref={inputRef}
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={colors.textTertiary}
        selectionColor={colors.accent}
        {...props}
        onFocus={event => { setFocused(true); props.onFocus?.(event) }}
        onBlur={event => { setFocused(false); props.onBlur?.(event) }}
        style={[typography.body, styles.input, {
          color: colors.textPrimary,
          backgroundColor: colors.surfaceRaised,
          borderColor: focused ? colors.accent : colors.separator
        }, props.style]}
      />
      {hint ? <Text style={[typography.footnote, { color: colors.textSecondary, marginHorizontal: spacing.xs }]}>{hint}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  input: { borderWidth: 1, borderRadius: radii.lg, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, minHeight: 48 }
})

// A stale notification or invite can reference a conversation that no longer exists.
export function MessageUnavailable({ title }: { title: string }) {
  const { snapshot } = useMessages()
  const { colors } = useTheme()
  const { t } = useTranslation()
  const loading = snapshot.status !== 'ready' && snapshot.status !== 'error'
  return (
    <Frame title={title}>
      <View style={{ flex: 1, justifyContent: 'center', gap: spacing.md }} accessibilityLiveRegion="polite">
        {loading ? (
          <ActivityIndicator color={colors.accent} accessibilityLabel={t('msg_loading')} />
        ) : (
          <EmptyState
            compact
            art={<ChatArt mode="list" scale={0.75} />}
            title={snapshot.status === 'error'
              ? t('msg_error', { message: snapshot.error ?? '' })
              : t('msg_unavailable_here')}
          />
        )}
      </View>
    </Frame>
  )
}

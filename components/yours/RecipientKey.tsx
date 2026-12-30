import React, { useEffect, useRef, useState } from 'react'
import { Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native'
import { ChevronDown, ChevronUp } from 'lucide-react-native'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@bsv/expo-wallet-toolbox/core/theme/ThemeContext'
import { spacing, typography } from '@bsv/expo-wallet-toolbox/core/theme/tokens'

// Keep the original value in the input for editing, selection and paste.
// Only a resolved raw key gets the preview. Payment links can contain other information.
export function RecipientInput({ identityKey, ...props }: TextInputProps & { identityKey?: string }) {
  const { colors } = useTheme()
  const input = useRef<TextInput>(null)
  const [focused, setFocused] = useState(false)
  const preview = !focused && !!identityKey && props.value?.trim().toLowerCase() === identityKey.toLowerCase()

  useEffect(() => {
    // Android Back can dismiss the keyboard without blurring the native field.
    if (Platform.OS !== 'android' || !focused) return
    const subscription = Keyboard.addListener('keyboardDidHide', () => input.current?.blur())
    return () => subscription.remove()
  }, [focused])

  return (
    <View style={styles.inputWrap}>
      <TextInput
        {...props}
        ref={input}
        accessible={!preview}
        importantForAccessibility={preview ? 'no' : 'auto'}
        multiline={false}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.input, { color: colors.textPrimary, opacity: preview ? 0 : 1 }]}
      />
      {preview && (
        <Pressable
          testID="recipient-key-preview"
          accessibilityRole="button"
          accessibilityLabel={props.placeholder}
          accessibilityValue={{ text: identityKey }}
          onPress={() => input.current?.focus()}
          style={styles.preview}
        >
          <Text numberOfLines={1} ellipsizeMode="middle" style={[styles.key, { color: colors.textPrimary }]}>
            {identityKey}
          </Text>
        </Pressable>
      )}
    </View>
  )
}

export function RecipientKey({ identityKey }: { identityKey: string }) {
  const { colors } = useTheme()
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(false)
  const Chevron = expanded ? ChevronUp : ChevronDown

  return (
    <View>
      <Pressable
        testID="recipient-key-toggle"
        accessibilityRole="button"
        accessibilityLabel={t('identity_key') + ', ' + identityKey}
        accessibilityState={{ expanded }}
        onPress={() => setExpanded(open => !open)}
        hitSlop={6}
        style={({ pressed }) => [styles.toggle, pressed && { opacity: 0.65 }]}
      >
        <Text numberOfLines={1} ellipsizeMode="middle" style={[styles.key, { flex: 1, color: colors.textPrimary }]}>
          {expanded ? t('identity_key') : identityKey}
        </Text>
        <Chevron size={17} color={colors.accent} />
      </Pressable>
      {expanded && (
        <Text selectable style={[styles.key, styles.full, { color: colors.textPrimary, backgroundColor: colors.fill }]}>
          {identityKey}
        </Text>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  inputWrap: { flex: 1, minWidth: 0, justifyContent: 'center' },
  input: { ...typography.body, padding: spacing.md },
  key: { fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontSize: 15, writingDirection: 'ltr' },
  preview: { ...StyleSheet.absoluteFill, justifyContent: 'center', paddingHorizontal: spacing.md },
  toggle: { flexDirection: 'row', alignItems: 'center', minHeight: 32, gap: spacing.sm },
  full: { fontSize: 13, lineHeight: 20, padding: spacing.sm, borderRadius: 10, overflow: 'hidden' }
})

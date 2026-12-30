import { useTranslation } from 'react-i18next'
import React, { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  AppState,
  Image,
  Keyboard,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native'
import { usePathname } from 'expo-router'
import { observer } from 'mobx-react-lite'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '@bsv/expo-wallet-toolbox/core/theme/ThemeContext'
import { typography } from '@bsv/expo-wallet-toolbox/core/theme/tokens'
import { Button } from '@bsv/expo-wallet-toolbox/ui/components/ui/Button'
import Sheet from '@bsv/expo-wallet-toolbox/ui/components/ui/Sheet'
import { usePermissionSheetBusy } from '@bsv/expo-wallet-toolbox/ui/components/ui/PermissionSheet'
import { canPickFeedbackImage, listenForScreenshot } from '@/modules/secure-surface'
import security from '@/stores/securityStore'
import onboarding from '@/stores/onboardingStore'
import ui from '@/stores/uiStore'
import tabs from '@/stores/TabStore'
import { kNEW_TAB_URL } from '@/shared/constants'
import { SwitchRow } from '@/components/settings/SwitchRow'
import { version } from '@/package.json'
import { invitation, loadScreenshots, registerFeedback, setScreenshots, useScreenshots } from './invitation'
import { useFeedback } from './useFeedback'
import { reactions } from './feedback'
import { faces, feedbackWords } from './words'

export const FeedbackHost = observer(function FeedbackHost() {
  const path = usePathname()
  const w = feedbackWords(useTranslation().i18n?.language)
  const insets = useSafeAreaInsets()
  const { colors } = useTheme()
  const [active, setActive] = useState(AppState.currentState === 'active')
  const [typing, setTyping] = useState(Keyboard.isVisible())
  const screenshots = useScreenshots()
  const approving = usePermissionSheetBusy()
  const safe =
    security.loaded &&
    !security.locked &&
    !security.authInFlight &&
    !approving &&
    !onboarding.visible &&
    !/^\/(?:auth|backup-check|copy-to-computer|vault|pair|approvals|identifier|manage-profiles|your-devices|wallet-access)/.test(
      path
    )
  const home = path === '/wallet' || (path === '/' && tabs.activeTab?.url === kNEW_TAB_URL && !ui.browserSheetOpen)
  const { form, open, close, edit, submit, draft, back, write, failed, opening, picking, toggleImage } = useFeedback(
    invitation,
    'yours-wallet',
    version,
    Platform.OS === 'ios' ? 'iOS' : 'Android',
    safe && active && !typing && !ui.addressFocused && home,
    async url => {
      await Linking.openURL(url)
    }
  )
  useEffect(() => {
    void loadScreenshots()
    const state = AppState.addEventListener('change', value => setActive(value === 'active'))
    const show = Keyboard.addListener('keyboardDidShow', () => setTyping(true))
    const hide = Keyboard.addListener('keyboardDidHide', () => setTyping(false))
    return () => {
      state.remove()
      show.remove()
      hide.remove()
    }
  }, [])
  useEffect(() => registerFeedback(() => open('settings')), [open])
  const editing = !!form && form.step !== 'ask'
  useEffect(() => {
    if (!active || !safe || !screenshots || editing) return
    return listenForScreenshot(() => open('screenshot'))
  }, [active, safe, screenshots, editing, open])
  useEffect(() => {
    if (form && (!safe || (!active && form.step === 'ask'))) close()
  }, [safe, active, form, close])
  if (!form || !safe) return null
  const shot = form.source === 'screenshot'
  const ink = { color: colors.textPrimary }
  const sub = [typography.subhead, { color: colors.textSecondary }]
  const heading = [styles.heading, ink]
  if (form.step === 'ask') {
    return (
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surfaceRaised, borderColor: colors.separator },
          shot ? { top: insets.top + 10 } : { bottom: insets.bottom + 112 }
        ]}
        accessibilityLiveRegion="polite"
      >
        <View style={styles.row}>
          <Text style={[typography.headline, ink, styles.fill]}>
            {w[form.source === 'settings' ? 'general' : form.source]}
          </Text>
          <Pressable
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel={w.close}
            hitSlop={9}
            style={({ pressed }) => [
              styles.dismiss,
              { backgroundColor: colors.fillSecondary, opacity: pressed ? 0.5 : 1 }
            ]}
          >
            <Ionicons name="close" size={18} color={colors.textPrimary} />
          </Pressable>
        </View>
        {shot ? (
          <>
            <Text style={sub}>{canPickFeedbackImage() ? w.attach : w.prompt}</Text>
            <Button label={w.title} size="medium" fullWidth onPress={() => write(null)} />
            <SwitchRow
              label={w.screenshots}
              icon="camera-outline"
              value={!!screenshots}
              onChange={value => {
                setScreenshots(value)
                if (!value) close()
              }}
              isLast
            />
          </>
        ) : (
          <View style={styles.row}>
            {reactions.map(key => (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={w[key]}
                onPress={() => write(key)}
                style={({ pressed }) => [
                  styles.reaction,
                  { backgroundColor: colors.fillSecondary, opacity: pressed ? 0.6 : 1 }
                ]}
              >
                <Text style={{ fontSize: 28 }}>{faces[key]}</Text>
                <Text style={[typography.caption1, ink, { textAlign: 'center' }]}>{w[key]}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
    )
  }
  const error = failed ? w[failed] : draft?.error ? w[draft.error] : ''
  const opened = form.step === 'opened'
  return (
    <Sheet
      visible
      fitContent={opened}
      heightPercent={0.9}
      title={w.title}
      onClose={close}
      onBack={
        opened || form.reaction
          ? () => {
              Keyboard.dismiss()
              back()
            }
          : undefined
      }
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 20) }]}
      >
        {opened ? (
          <>
            <Ionicons name="open-outline" size={36} color={colors.textPrimary} />
            <Text style={heading}>{w.opened}</Text>
            {form.copied && <Text style={[typography.body, ink]}>{w.paste}</Text>}
            <Text style={sub}>{w.finish}</Text>
            <Button label={w.done} onPress={close} fullWidth />
          </>
        ) : (
          <>
            <Text style={heading}>
              {form.reaction ? (form.reaction === 'bad' ? w.improve : w.positive) : w.general}
            </Text>
            <TextInput
              editable={!opening}
              value={form.text}
              onChangeText={edit}
              multiline
              maxLength={1500}
              placeholder={w.placeholder}
              accessibilityLabel={w.general}
              placeholderTextColor={colors.textSecondary}
              autoFocus
              style={[styles.input, ink, { backgroundColor: colors.fillSecondary }]}
            />
            {canPickFeedbackImage() && (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityLabel={w.addImage}
                accessibilityHint={form.image ? w.paste : w.attach}
                accessibilityState={{ checked: !!form.image, disabled: picking || opening, busy: picking }}
                disabled={picking || opening}
                onPress={() => void toggleImage()}
                style={({ pressed }) => [
                  styles.row,
                  styles.attachment,
                  {
                    backgroundColor: colors.fillSecondary,
                    borderColor: form.image ? colors.textPrimary : 'transparent',
                    opacity: pressed ? 0.65 : 1
                  }
                ]}
              >
                {picking ? (
                  <ActivityIndicator color={colors.textPrimary} />
                ) : (
                  <Ionicons name={form.image ? 'checkbox' : 'square-outline'} size={24} color={colors.textPrimary} />
                )}
                <View style={styles.caption}>
                  <Text style={[typography.headline, ink]}>{w.addImage}</Text>
                  <Text style={sub}>{form.image ? w.paste : w.attach}</Text>
                </View>
                {form.image ? (
                  <Image
                    accessible={false}
                    resizeMode="contain"
                    style={[styles.preview, { backgroundColor: colors.surfaceRaised }]}
                    source={{ uri: 'data:image/jpeg;base64,' + form.image }}
                  />
                ) : (
                  <Ionicons name="images-outline" size={23} color={colors.textSecondary} />
                )}
              </Pressable>
            )}
            <Text style={sub}>{w.privacy}</Text>
            <Text style={sub}>
              Yours Wallet {version} · {Platform.OS === 'ios' ? 'iOS' : 'Android'} · GitHub
            </Text>
            {error ? (
              <Text accessibilityRole="alert" style={{ color: colors.error }}>
                {error}
              </Text>
            ) : null}
            <Button
              label={form.image ? w.copyReview : w.review}
              icon="open-outline"
              fullWidth
              disabled={!draft?.url || opening || picking}
              onPress={() => void submit()}
            />
            <Button label={w.skip} fullWidth variant="plain" onPress={close} />
          </>
        )}
      </ScrollView>
    </Sheet>
  )
})

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  card: {
    position: 'absolute',
    alignSelf: 'center',
    width: '92%',
    maxWidth: 420,
    padding: 16,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 12,
    zIndex: 55,
    elevation: 14,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 8 }
  },
  fill: { flex: 1 },
  dismiss: { height: 34, width: 34, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  reaction: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 18
  },
  attachment: { padding: 14, borderRadius: 18, borderWidth: 1 },
  caption: { flex: 1, gap: 4 },
  preview: { width: 64, height: 92, borderRadius: 10 },
  content: { padding: 22, gap: 14 },
  heading: { ...typography.title2, fontWeight: '700' },
  input: { ...typography.body, minHeight: 116, maxHeight: 170, textAlignVertical: 'top', borderRadius: 18, padding: 16 }
})

import React from 'react'
import { Switch, View } from 'react-native'
import { observer } from 'mobx-react-lite'
import { useTranslation } from 'react-i18next'
import {
  setRequireAuthUntrusted,
  useWalletPreferences
} from '@bsv/expo-wallet-toolbox/core/permissions/walletPreferences'
import { type Choice, useSecurityControls } from '@/components/settings/useSecurityControls'
import securityStore from '@/stores/securityStore'
import { Button, Small, T, row, useColors } from './UI'

function Control({
  title,
  detail,
  enabled,
  change,
  choice,
  choiceLabel,
  disabled
}: {
  title: string
  detail: string
  enabled: boolean
  change: (on: boolean) => void
  choice?: Choice
  choiceLabel?: string
  disabled: boolean
}) {
  const c = useColors()
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: 20, padding: 15, gap: 12 }}>
      <View style={row}>
        <View style={{ flex: 1, gap: 4 }}>
          <T weight="bold">{title}</T>
          <T size={13} color={c.muted}>
            {detail}
          </T>
        </View>
        <Switch
          accessibilityLabel={title}
          value={enabled}
          onValueChange={change}
          thumbColor={enabled ? c.bg : undefined}
          trackColor={{ true: c.green }}
          disabled={disabled}
        />
      </View>
      {enabled && choice && (
        <>
          <Small>{choiceLabel}</Small>
          <View style={[row, { flexWrap: 'wrap', gap: 6 }]}>
            {choice.options.map(o => (
              <Button
                key={o.key}
                small
                primary={choice.value === o.key}
                label={o.label}
                accessibilityLabel={o.label + (choice.value === o.key ? ', selected' : '')}
                disabled={disabled}
                onPress={() => choice.onChange(o.key)}
              />
            ))}
          </View>
        </>
      )}
    </View>
  )
}

export const DeviceSecurity = observer(function DeviceSecurity() {
  const { t } = useTranslation()
  const prefs = useWalletPreferences()
  const { setAppLock, setPaymentAuth, lockAfterChoice, payAuthChoice } = useSecurityControls()
  const busy = securityStore.authInFlight
  return (
    <>
      <Small>All wallets on this device</Small>
      <Control
        title={t('app_lock')}
        detail={t('app_lock_subtitle')}
        disabled={busy}
        enabled={securityStore.appLockEnabled}
        change={setAppLock}
        choiceLabel={t('app_lock_after')}
        choice={lockAfterChoice}
      />
      <Control
        title={t('payment_auth')}
        detail={t('payment_auth_subtitle')}
        disabled={busy}
        enabled={securityStore.paymentAuthEnabled}
        change={setPaymentAuth}
        choiceLabel={t('payment_auth_over')}
        choice={payAuthChoice}
      />
      <Control
        title={t('hide_in_app_switcher')}
        detail={t('hide_in_app_switcher_subtitle')}
        disabled={busy}
        enabled={securityStore.hideInAppSwitcher}
        change={v => securityStore.setHideInAppSwitcher(v)}
      />
      <Small>This deck</Small>
      <Control
        title={t('payment_auth_untrusted')}
        detail={t('payment_auth_untrusted_subtitle')}
        disabled={busy}
        enabled={prefs.requireAuthUntrusted}
        change={async on => {
          if (!on && !(await securityStore.authenticate(t('payment_auth_change_prompt')))) return
          setRequireAuthUntrusted(on)
        }}
      />
    </>
  )
})

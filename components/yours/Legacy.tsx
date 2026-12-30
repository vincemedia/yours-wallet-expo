import { ExtensionSummary } from './ExtensionSummary'
import type { useExtensionInventory } from './useExtensionInventory'
import { router } from 'expo-router'
import { Discovery } from './Discovery'
import React, { useState } from 'react'
import { useLocalStorage } from '@bsv/expo-wallet-toolbox/core/context/LocalStorageProvider'
import { useWallet } from '@bsv/expo-wallet-toolbox/core/context/WalletContext'
import { getProfilesState } from '@bsv/expo-wallet-toolbox/core/profiles/profileStore'
import { wocConfigFor } from '@bsv/expo-wallet-toolbox/core/pay/rails/address'
import { confirmSecretAuth } from '@bsv/expo-wallet-toolbox/ui/components/ui/secretAuthGate'
import { legacyAddresses } from './legacyAddresses'
import { T, Small, Button, useColors } from './UI'

type Extension = ReturnType<typeof useExtensionInventory>

export function ExtensionStatus({
  extension,
  settings,
  hasCards
}: {
  extension: Extension
  settings?: boolean
  hasCards?: boolean
}) {
  const c = useColors()
  if (!extension) return null
  const { loading, enabled, message, cards, toggle, retry } = extension
  if (extension.mobile && !enabled && hasCards && !settings) return null
  if (loading) return <T accessibilityLiveRegion="polite">Checking extension collectibles…</T>
  if (enabled && !message && cards.length && !settings) return null
  return (
    <>
      <Small>Yours extension · Collectibles</Small>
      {enabled ? (
        <>
          <T>
            {message ||
              (cards.length
                ? 'Extension collectibles appear in Collection.'
                : 'No collectibles found at the checked addresses or in extension storage. Check the original network and account.')}
          </T>
          <Button small label="Refresh extension collectibles" onPress={retry} />
          {settings && <Button small label="Stop syncing collectibles" onPress={toggle} />}
        </>
      ) : (
        <>
          <T color={c.muted}>
            {' '}
            {extension.mobile
              ? 'Used a Yours extension phrase for mobile recovery? Check the extension addresses for those same words without changing your mobile wallet.'
              : 'Find collectibles from this extension wallet.'}{' '}
            This shares public addresses and signs in to 1Sat with your extension identity. Your words stay on this
            device.
          </T>
          <Button small label="Find extension collectibles" onPress={toggle} />
        </>
      )}
    </>
  )
}

export function Legacy({ extension }: { extension?: Extension }) {
  const { activeProfile, selectedNetwork } = useWallet()
  const { getMnemonicMaterial } = useLocalStorage()
  const c = useColors()
  const [addresses, show] = useState<ReturnType<typeof legacyAddresses>>()
  const [message, explain] = useState('')
  const [busy, wait] = useState(false)
  const woc = wocConfigFor(selectedNetwork)
  if (!woc || (selectedNetwork !== 'main' && selectedNetwork !== 'test'))
    return <T>Address lookup is unavailable on this network.</T>
  async function inspect() {
    if (busy || (selectedNetwork !== 'main' && selectedNetwork !== 'test')) return
    wait(true)
    try {
      if (!(await confirmSecretAuth('View legacy addresses'))) return
      const raw = await getMnemonicMaterial()
      const state = getProfilesState()
      const identity = state.profiles[activeProfile]?.identityKey
      if (!raw || !identity || state.active !== activeProfile) throw Error()
      const next = legacyAddresses(raw, activeProfile, identity, selectedNetwork)
      show(next)
      explain(next ? '' : 'This deck does not have a Yours extension import. Switch to its original imported deck.')
    } catch {
      explain('Could not read the active wallet. Unlock it and try again.')
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <ExtensionStatus extension={extension} settings />
      {extension && (
        <ExtensionSummary key={activeProfile + selectedNetwork} profile={activeProfile} chain={selectedNetwork} />
      )}
      <Small>{woc.network} · Read only</Small>
      <T>Your extension balance stays separate from Cash. Check the original addresses before moving anything.</T>
      {!addresses && (
        <Button
          primary
          label={busy ? 'Opening…' : 'Show my addresses'}
          disabled={busy}
          onPress={() => void inspect()}
        />
      )}
      {!!message && <T>{message}</T>}
      {addresses && (
        <>
          <T color={c.muted}>
            Each address check shares the selected public address with WhatsOnChain and 1Sat. Results cover standard
            payment outputs in the first 2,000 records. They can omit inscriptions and other scripts.
          </T>
          <Discovery addresses={addresses} woc={woc} network={selectedNetwork} />
          <Small>Move BSV from the extension</Small>
          <T>
            1. Open your receiving address below. Check that the deck and network match the wallet you want to fund.
          </T>
          <T>
            2. Copy the address or scan it in the extension. Send a small BSV payment first. Check the destination,
            amount and network fee there before approving.
          </T>
          <T>
            3. Keep the receiving screen open. Verify the payment in Cash and compare both receipts before moving more.
          </T>
          <T color={c.muted}>
            Use this address for BSV only. Keep ordinals and tokens in the extension until you have a compatible
            transfer method. This app never sweeps your old addresses.
          </T>
          <Button primary label="Show BSV receiving address" onPress={() => router.push('/pay?cell=get-address')} />
        </>
      )}
    </>
  )
}

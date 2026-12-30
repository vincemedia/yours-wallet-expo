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

export function Legacy() {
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
            Each check shares only the selected public address with WhatsOnChain. Results cover standard payment outputs
            in the first 2,000 records. They can omit inscriptions and other scripts.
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

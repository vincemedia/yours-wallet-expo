import { showAlert } from '@bsv/expo-wallet-toolbox/ui/components/ui/AlertCard'
import React, { useRef, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { ArrowLeft } from 'lucide-react-native'
import { useWallet } from '@bsv/expo-wallet-toolbox/core/context/WalletContext'
import { useLocalStorage } from '@bsv/expo-wallet-toolbox/core/context/LocalStorageProvider'
import { getProfilesState } from '@bsv/expo-wallet-toolbox/core/profiles/profileStore'
import { generateMnemonicWallet } from '@bsv/expo-wallet-toolbox/core/mnemonicWallet'
import { backupAttestation } from '@bsv/expo-wallet-toolbox/core/services/vault/backupAttestation'
import { confirmSecretAuth } from '@bsv/expo-wallet-toolbox/ui/components/ui/secretAuthGate'
import { T, IconButton, Button, useColors } from '@/components/yours/UI'
import { Pills } from '@/components/yours/Browse'
import { saveIndependentWallet } from '@/components/yours/independentWallet'

export default function IndependentWallet() {
  const c = useColors()
  const {
    activeProfile,
    selectedNetwork,
    profilesSupported,
    switchProfile,
    walletBuilt,
    walletBuilding,
    switchingProfile
  } = useWallet()
  const { getMnemonicMaterial, replaceMnemonicMaterial, secretsReady } = useLocalStorage()
  const [network, choose] = useState(selectedNetwork === 'main' ? 'Mainnet' : 'Testnet')
  const [busy, setBusy] = useState(false)
  const locked = useRef(false)
  const ready = walletBuilt && !walletBuilding && !switchingProfile && profilesSupported && secretsReady
  async function create() {
    if (!ready || locked.current) return
    locked.current = true
    setBusy(true)
    let saved = false
    try {
      if (!(await confirmSecretAuth('Create an independent wallet'))) return
      const profile = await saveIndependentWallet({
        source: { words: generateMnemonicWallet().mnemonic },
        network: network === 'Mainnet' ? 'main' : 'test',
        active: activeProfile,
        restore: false,
        read: getMnemonicMaterial,
        replace: replaceMnemonicMaterial,
        saved: () => {
          saved = true
        }
      })
      await backupAttestation.markPending(profile.identityKey)
      await switchProfile(profile.index)
      const current = getProfilesState()
      if (current.active !== profile.index || current.profiles[current.active]?.identityKey !== profile.identityKey)
        throw Error()
      router.dismissTo('/')
      const choice = await showAlert({
        title: 'Back up Wallet ' + (profile.index + 1),
        message: 'Save its own recovery phrase before receiving funds. You can also do this from Settings.',
        buttons: [
          { text: 'Later', style: 'cancel', key: 'cancel' },
          { text: 'Back up now', key: 'backup' }
        ]
      })
      if (choice === 'backup' && getProfilesState().active === profile.index) router.push('/auth/mnemonic?flow=backup')
    } catch {
      if (saved) router.dismissTo('/')
      await showAlert({
        title: saved ? 'Wallet saved' : 'Could not create wallet',
        message: saved
          ? 'Check your decks before trying again. Back up the new wallet before use.'
          : 'Unlock your wallet and check that you have space for another profile.'
      })
    } finally {
      locked.current = false
      setBusy(false)
    }
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: 24, gap: 18 }}>
        <IconButton icon={ArrowLeft} label="Back" disabled={busy} onPress={() => router.back()} />
        <T size={30} weight="heavy">
          New independent wallet
        </T>
        <T>
          Only its own recovery phrase can restore this wallet. Keep a separate backup for each wallet, including its
          encrypted history.
        </T>
        <View collapsable={false} pointerEvents={busy ? 'none' : 'auto'}>
          <Pills labels={['Mainnet', 'Testnet']} value={network} choose={choose} />
        </View>
        <T color={c.muted}>
          {network === 'Mainnet'
            ? 'Mainnet uses real BSV. Back up before receiving any funds.'
            : 'Testnet uses practice coins only.'}
        </T>
        <Button
          primary
          disabled={!ready || busy}
          label={busy ? 'Creating…' : 'Create ' + network + ' wallet'}
          onPress={() => void create()}
        />
      </ScrollView>
    </SafeAreaView>
  )
}

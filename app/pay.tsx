import React from 'react'
import { PayScreen } from '@bsv/expo-wallet-toolbox/ui'
import { useWallet } from '@bsv/expo-wallet-toolbox/core/context/WalletContext'
import { storageMatchesNetwork } from '@bsv/expo-wallet-toolbox/core/net/chainMatch'
import { useProfiles } from '@bsv/expo-wallet-toolbox/core/profiles/profileStore'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { T, Button, useColors } from '@/components/yours/UI'

export default function Pay() {
  const c = useColors()
  const { walletBuilt, walletBuilding, activeProfile, selectedNetwork, storage, walletUserId } = useWallet()
  const state = useProfiles()
  if (
    !walletBuilt ||
    walletBuilding ||
    state.active !== activeProfile ||
    !storageMatchesNetwork(storage, selectedNetwork)
  )
    return (
      <SafeAreaView style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 16, backgroundColor: c.bg }}>
        <T size={23} weight="heavy">
          {walletBuilding ? 'Opening your wallet…' : 'Wallet unavailable'}
        </T>
        <T>Check your active deck and network before starting a payment.</T>
        <Button label="Back to wallet" onPress={() => router.dismissTo('/')} />
      </SafeAreaView>
    )
  return <PayScreen key={[activeProfile, selectedNetwork, walletUserId].join(':')} dismissTo="/" />
}

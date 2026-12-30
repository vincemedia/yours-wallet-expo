import { networkName } from '@/components/yours/network'
import React, { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, ScrollView, View } from 'react-native'
import { useFonts } from 'expo-font'
import { router, useFocusEffect } from 'expo-router'
import { observer } from 'mobx-react-lite'
import { useLocalStorage } from '@bsv/expo-wallet-toolbox/core/context/LocalStorageProvider'
import { useWallet } from '@bsv/expo-wallet-toolbox/core/context/WalletContext'
import { getActiveProfileIndex, updateProfile } from '@bsv/expo-wallet-toolbox/core/profiles/profileStore'
import { e2eSafeChain } from '@bsv/expo-wallet-toolbox/core/e2e/mode'
import { Pills } from '@/components/yours/Browse'
import launchStore from '@/stores/launchStore'
import securityStore from '@/stores/securityStore'
import { Bamboo } from '@/components/yours/Bamboo'
import { T, Button, useColors } from '@/components/yours/UI'
import { Demo, Live, Previews } from '@/components/yours/Wallet'

export default observer(function Home() {
  const c = useColors()
  const { secretsReady, hasStoredIdentity, unlock } = useLocalStorage()
  const { walletBuilt, walletBuilding, rebuildWallet, selectedNetwork, finalizeConfig, configStatus } = useWallet()
  const selectNetwork = (label: string) => {
    const network = e2eSafeChain(label === 'Testnet' ? 'test' : 'main')
    if (network === selectedNetwork || identity !== 'empty' || walletBuilt) return
    // There is no wallet to rebuild yet. Use the same profile the next launch will read.
    if (finalizeConfig({ network, method: 'mnemonic', wabUrl: 'noWAB', storageUrl: 'local' })) {
      void updateProfile(getActiveProfileIndex(), { network })
    }
  }
  const [identity, setIdentity] = useState<'stored' | 'empty' | 'unknown' | 'error'>('unknown')
  const [previews] = useState(() => new Previews())
  const locked = securityStore.locked
  useEffect(() => {
    if (locked || identity === 'empty') previews.clear()
  }, [locked, identity, previews])
  const [preview, showDemo] = useState(false)
  useEffect(() => {
    if (locked || !walletBuilt) showDemo(false)
  }, [locked, walletBuilt])
  const [setup, setSetup] = useState(false)
  const [retry, refresh] = useState(0)
  const [ready, error] = useFonts({
    Outfit: require('@/assets/yours/outfit-400.ttf'),
    OutfitSemi: require('@/assets/yours/outfit-600.ttf'),
    OutfitExtra: require('@/assets/yours/outfit-800.ttf')
  })
  useFocusEffect(
    useCallback(() => {
      let active = true
      if (secretsReady)
        void hasStoredIdentity().then(
          found => {
            if (active) setIdentity(found ? 'stored' : 'empty')
          },
          () => {
            if (active) setIdentity('error')
          }
        )
      return () => {
        active = false
      }
      // Recheck stored identity after a wallet transition or an explicit retry.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [secretsReady, hasStoredIdentity, walletBuilt, retry])
  )
  const waiting = (!ready && !error) || !secretsReady || identity === 'unknown'
  useEffect(() => {
    if (!waiting) launchStore.markBrowserReady()
  }, [waiting])
  const loading = (
    <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: 'center' }}>
      <ActivityIndicator color={c.green} />
    </View>
  )
  if (waiting || securityStore.locked || (setup && configStatus === 'initial')) return loading
  if (walletBuilt && preview) return <Demo returning exit={() => showDemo(false)} />
  if (walletBuilt) return <Live previews={previews} preview={() => showDemo(true)} />
  if (walletBuilding) return loading
  if (identity === 'empty' && !setup) return <Demo exit={() => setSetup(true)} />
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{
        flexGrow: 1,
        justifyContent: 'center',
        paddingHorizontal: 26,
        paddingVertical: 64,
        gap: 16
      }}
    >
      <View accessible accessibilityRole="header" accessibilityLabel="Yours">
        <Bamboo height={46} wordmark ink={c.text} />
      </View>
      {identity === 'empty' ? (
        <>
          <T color={c.muted} size={18}>
            Keep your collectibles and Bitcoin SV together in your own deck.
          </T>
          <Pills
            labels={e2eSafeChain('main') === 'main' ? ['Mainnet', 'Testnet'] : ['Testnet']}
            value={networkName(selectedNetwork)}
            choose={selectNetwork}
          />
          <T color={c.muted}>
            {selectedNetwork === 'main'
              ? 'Mainnet uses real BSV. Back up your recovery phrase offline before receiving funds.'
              : 'Testnet uses practice coins with no cash value. Use a separate recovery phrase.'}
          </T>
          <Button label="Create a wallet" primary onPress={() => router.push('/auth/mnemonic')} />
          <Button label="Restore a wallet" onPress={() => router.push('/auth/restore')} />
          <Button label="Try the demo" onPress={() => setSetup(false)} />
        </>
      ) : (
        <>
          <T size={25} weight="bold">
            {identity === 'error' ? 'Cannot check secure storage' : 'Open your wallet'}
          </T>
          <Button
            label="Retry"
            primary
            onPress={() => {
              refresh(n => n + 1)
              if (identity === 'stored')
                void unlock().then(ok => {
                  if (ok.status === 'unlocked') void rebuildWallet()
                })
            }}
          />
          <Button label="Wallet settings" onPress={() => router.push('/wallet/settings')} />
        </>
      )}
    </ScrollView>
  )
})

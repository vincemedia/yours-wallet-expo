import { RecoveryHeader } from '@/components/yours/RecoveryHeader'
import React from 'react'
import { ScrollView } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { FileKey, Laptop, QrCode, Puzzle, Layers, SlidersHorizontal, Wallet } from 'lucide-react-native'
import { useWallet } from '@bsv/expo-wallet-toolbox/core/context/WalletContext'
import { T, Small, Row, useColors } from '@/components/yours/UI'

export default function Restore() {
  const c = useColors()
  const { selectedNetwork, walletBuilt } = useWallet()
  const open = (source: string) => () => router.push({ pathname: '/auth/yours', params: { source } })
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <RecoveryHeader network={selectedNetwork} back={() => router.back()} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 12, gap: 12 }}>
        <T size={30} weight="heavy">
          {walletBuilt ? 'Import independent wallet' : 'Restore a wallet'}
        </T>
        <T color={c.muted}>Where did you create your wallet? The same words can open different addresses.</T>
        <Small>Browser extension</Small>
        <Row
          icon={Puzzle}
          title="Import from Yours extension"
          detail="Yours or Panda recovery phrase or JSON · Find collectibles"
          onPress={open('Extension')}
        />
        <Row icon={Layers} title="RelayX" detail="Use the RelayX ordinal address" onPress={open('RelayX')} />
        <Row icon={Wallet} title="Twetch" detail="Use the Twetch payment address" onPress={open('Twetch')} />
        <Row
          icon={SlidersHorizontal}
          title="Other wallet"
          detail="Enter custom derivation paths"
          onPress={open('Custom')}
        />
        <Small>Mobile wallet</Small>
        <Row
          icon={FileKey}
          title={walletBuilt ? 'Mobile recovery phrase' : 'Recovery phrase or key'}
          detail="Only for a wallet created in the mobile app"
          onPress={walletBuilt ? open('Mobile') : () => router.push('/auth/mnemonic?flow=import')}
        />
        {!walletBuilt && (
          <>
            <Row
              icon={QrCode}
              title="Scan backup shares"
              detail="Use matching printed mobile QR shares"
              onPress={() => router.push('/auth/scan-shares')}
            />
            <Row
              icon={Laptop}
              title="Copy from desktop"
              detail="Pair with your compatible desktop wallet"
              onPress={() => router.push('/auth/copy-from-desktop')}
            />
          </>
        )}
        <T color={c.muted}>
          Keep the original wallet and encrypted backups until you have checked your balances, transactions and
          collectibles.
        </T>
      </ScrollView>
    </SafeAreaView>
  )
}

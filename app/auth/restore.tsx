import React from 'react'
import { ScrollView } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { ArrowLeft, FileKey, Laptop, QrCode, Puzzle } from 'lucide-react-native'
import { useWallet } from '@bsv/expo-wallet-toolbox/core/context/WalletContext'
import { T, Small, Row, IconButton, dark } from '@/components/yours/UI'
import { networkName } from '@/components/yours/network'

export default function Restore() {
  const { selectedNetwork, walletBuilt } = useWallet()
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: dark.bg }}>
      <ScrollView contentContainerStyle={{ padding: 24, gap: 16 }}>
        <IconButton icon={ArrowLeft} label="Back" onPress={() => router.back()} />
        <Small>{networkName(selectedNetwork)}</Small>
        <T size={32} weight="heavy">
          Restore a wallet
        </T>
        <T color={dark.muted}>
          Where did you make the backup? The same words can open different addresses depending on the wallet.
        </T>
        {walletBuilt ? (
          <Row icon={FileKey} title="Import independent wallet" onPress={() => router.replace('/auth/yours')} />
        ) : (
          <>
            <Row
              icon={FileKey}
              title="Recovery phrase or key"
              detail="From Yours Wallet mobile or a compatible backup"
              onPress={() => router.push('/auth/mnemonic?flow=import')}
            />
            <Row
              icon={Puzzle}
              title="Import from Yours extension"
              detail="Phrase or JSON backup · Preview old addresses first"
              onPress={() => router.push('/auth/yours')}
            />
            <Row
              icon={QrCode}
              title="Scan backup shares"
              detail="Use matching printed QR shares from a mobile wallet"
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
        <T color={dark.muted}>
          Keep the original wallet and encrypted history backups until you have checked your balances, transactions and
          collectibles.
        </T>
      </ScrollView>
    </SafeAreaView>
  )
}

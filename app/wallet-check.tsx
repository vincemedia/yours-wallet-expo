import React from 'react'
import { Redirect } from 'expo-router'
import { WalletCheckScreen } from '@bsv/expo-wallet-toolbox/ui'

export default function DevelopmentScreen() {
  return __DEV__ ? <WalletCheckScreen /> : <Redirect href="/" />
}

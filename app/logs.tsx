import React from 'react'
import { Redirect } from 'expo-router'
import { LogsScreen } from '@bsv/expo-wallet-toolbox/ui'

export default function DevelopmentScreen() {
  return __DEV__ ? <LogsScreen /> : <Redirect href="/" />
}

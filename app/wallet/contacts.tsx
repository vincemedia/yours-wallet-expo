import React from 'react'
import { ContactsScreen } from '@bsv/expo-wallet-toolbox/ui'
import { backToYours } from '@/components/wallet/WalletTabHeader'

export default function Contacts() {
  return <ContactsScreen onBack={backToYours} />
}

import React from 'react'
import { useLocalSearchParams } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useWallet } from '@bsv/expo-wallet-toolbox/core/context/WalletContext'
import { WalletConfigScreen } from '@bsv/expo-wallet-toolbox/ui'

export default function WalletConfig() {
  const { section } = useLocalSearchParams<{ section?: string }>()
  const { activeProfile, selectedNetwork } = useWallet()
  const { i18n } = useTranslation()
  const backup = section === 'backup'
  const title = backup ? 'History and wallet files' : 'Advanced settings'
  return (
    <WalletConfigScreen
      key={[activeProfile, selectedNetwork, backup].join(':')}
      title={i18n.language.startsWith('en') ? title : undefined}
      hideLogout={backup}
    />
  )
}

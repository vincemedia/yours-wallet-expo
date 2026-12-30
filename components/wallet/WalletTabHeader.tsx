import React from 'react'
import { router } from 'expo-router'
import { ScreenHeader } from '@bsv/expo-wallet-toolbox/ui/components/ui/ScreenHeader'

export function backToYours() {
  if (router.canGoBack()) router.back()
  else router.replace('/')
}

export function WalletTabHeader({
  title,
  center,
  trailing,
  scrolled
}: {
  title: string
  center?: React.ReactNode
  trailing?: React.ReactNode
  scrolled?: boolean
}) {
  return <ScreenHeader title={title} center={center} onBack={backToYours} trailing={trailing} scrolled={scrolled} />
}

import React from 'react'
import { Coins } from 'lucide-react-native'
import { router } from 'expo-router'
import { useMandala } from '@bsv/expo-wallet-toolbox/ui/hooks/useMandala'
import { formatTokenAmountWithUnit } from '@bsv/expo-wallet-toolbox/ui/tokenFormat'
import { Row } from './UI'

export function TokenRows({ hidden }: { hidden: boolean }) {
  const { balances } = useMandala()
  return (
    <>
      {balances?.map(({ asset, units }) => (
        <Row
          key={asset.assetId}
          icon={Coins}
          title={asset.label}
          detail={asset.issuerName}
          amount={hidden ? '••••' : (formatTokenAmountWithUnit(units, asset) ?? 'Unavailable')}
          onPress={() => router.push({ pathname: '/assets', params: { token: asset.assetId } })}
        />
      ))}
    </>
  )
}

import React, { useState } from 'react'
import { View } from 'react-native'
import { getUtxosForAddress, type WocConfig } from '@bsv/expo-wallet-toolbox/core/pay/rails/address'
import { inspectedSatoshis } from './legacyAddresses'
import { addressInventory } from './extensionInventory'
import { Button, Small, T, useColors } from './UI'

function Address({
  label,
  address,
  woc,
  network
}: {
  label: string
  address: string
  woc: WocConfig
  network: 'main' | 'test'
}) {
  const c = useColors()
  const [busy, wait] = useState(false)
  const [outputs, set] = useState('')
  const [inscriptions, show] = useState('')
  async function check() {
    wait(true)
    const cancel = new AbortController()
    const timer = setTimeout(() => cancel.abort(), 12000)
    try {
      await Promise.all([
        getUtxosForAddress(woc, address)
          .then(rows => {
            const sats = inspectedSatoshis(rows)
            set(sats.toLocaleString('en-US') + ' sats in ' + rows.length + ' standard outputs checked')
          })
          .catch(() => set('Payment lookup unavailable. Try again.')),
        addressInventory(address, network, cancel.signal)
          .then(({ cards, partial }) =>
            show(
              (partial ? 'Incomplete index · ' : '') +
                cards.length +
                ' indexed collectibles' +
                (cards.length
                  ? ' · ' +
                    cards
                      .slice(0, 3)
                      .map(c => c.name)
                      .join(', ')
                  : '')
            )
          )
          .catch(() => show('Collectible index unavailable. Check your original wallet.'))
      ])
    } finally {
      clearTimeout(timer)
      wait(false)
    }
  }
  return (
    <View style={{ gap: 9, padding: 15, borderRadius: 18, backgroundColor: c.raised }}>
      <Small>{label}</Small>
      <T selectable>{address}</T>
      {!!outputs && <T>{outputs}</T>}
      {!!inscriptions && <T>{inscriptions}</T>}
      <Button disabled={busy} label={busy ? 'Checking…' : 'Check ' + label + ' address'} onPress={() => void check()} />
    </View>
  )
}
export function Discovery({
  addresses,
  woc,
  network
}: {
  addresses: { payment: string; ordinal: string; identity: string }
  woc: WocConfig
  network: 'main' | 'test'
}) {
  return (
    <>
      <T>
        Compare these addresses with your original wallet. Each optional check shares that public address with
        WhatsOnChain and 1Sat.
      </T>
      {(['payment', 'ordinal'] as const).map(label => (
        <Address key={label + addresses[label]} {...{ label, woc, network }} address={addresses[label]} />
      ))}
      <Small>Signing identity</Small>
      <T selectable>{addresses.identity}</T>
      <T color={useColors().muted}>
        These optional checks cover individual addresses. Collection can also check your 1Sat deposit addresses and
        extension storage after restore.
      </T>
    </>
  )
}

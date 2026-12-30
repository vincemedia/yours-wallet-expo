import React, { useEffect, useRef, useState } from 'react'
import { confirmSecretAuth } from '@bsv/expo-wallet-toolbox/ui/components/ui/secretAuthGate'
import { useLocalStorage } from '@bsv/expo-wallet-toolbox/core/context/LocalStorageProvider'
import { getProfilesState } from '@bsv/expo-wallet-toolbox/core/profiles/profileStore'
import { useHideBalance } from '@bsv/expo-wallet-toolbox/core/hideBalance'
import { extensionSource } from './extensionSource'
import { readExtensionSummary } from './extensionStorage'
import { Button, Small, T } from './UI'

export function ExtensionSummary({ profile, chain }: { profile: number; chain: 'main' | 'test' }) {
  const { getMnemonicMaterial } = useLocalStorage()
  const [hidden] = useHideBalance()
  const [data, set] = useState<Awaited<ReturnType<typeof readExtensionSummary>>>()
  const [message, explain] = useState('')
  const [busy, wait] = useState(false)
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])
  const check = async () => {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    const { signal } = controller
    wait(true)
    explain('')
    set(undefined)
    try {
      if (!(await confirmSecretAuth('Review extension balances and recent activity')) || signal.aborted) return
      const raw = await getMnemonicMaterial()
      const state = getProfilesState()
      const identity = state.profiles[profile]?.identityKey
      if (!identity || !raw || state.active !== profile || signal.aborted) throw Error()
      const source = extensionSource(raw, profile, identity, chain, true)
      if (!source?.enabled) throw Error()
      const result = await readExtensionSummary(source.wallet, source.identityKey, chain, signal)
      if (!signal.aborted && getProfilesState().active === profile) set(result)
    } catch {
      if (!signal.aborted) explain('Couldn’t open extension storage. Check your deck and connection.')
    } finally {
      active.current = null
      if (!signal.aborted) wait(false)
    }
  }
  const amount = (n: number) => (hidden ? '••••' : n.toLocaleString() + ' sats')
  return (
    <>
      <Small>Extension balances and activity</Small>
      <T>
        Sign in to 1Sat with your extension identity to read its stored outputs and recent payments. These amounts stay
        separate from Cash.
      </T>
      <Button
        label={busy ? 'Checking storage…' : data ? 'Refresh extension balances' : 'Check extension balances'}
        disabled={busy}
        onPress={() => void check()}
      />
      {!!message && <T accessibilityRole="alert">{message}</T>}
      {data && (
        <>
          <T weight="bold">Stored BSV · {data.balance === undefined ? 'Unavailable' : amount(data.balance)}</T>
          <Small>BSV21 · Base units</Small>
          {!data.tokens ? (
            <T>Token balances unavailable</T>
          ) : !data.tokens.length ? (
            <T>No BSV21 outputs</T>
          ) : (
            data.tokens.map(token => (
              <T key={token.id} selectable>
                {hidden ? '••••' : token.units} units · {token.id}
              </T>
            ))
          )}
          <Small>Recent transactions</Small>
          {!data.history ? (
            <T>History unavailable</T>
          ) : (
            <>
              <T>
                Showing {data.history.rows.length} of {data.history.totalActions}
              </T>
              {data.history.rows.map(row => (
                <T key={row.txid} selectable>
                  {row.outgoing ? 'Sent' : 'Received'} · {amount(row.sats)}
                  {'\n'}
                  {row.txid}
                </T>
              ))}
            </>
          )}
        </>
      )}
    </>
  )
}

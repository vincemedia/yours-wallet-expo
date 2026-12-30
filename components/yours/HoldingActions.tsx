import { getProfilesState } from '@bsv/expo-wallet-toolbox/core/profiles/profileStore'
import { confirmSecretAuth } from '@bsv/expo-wallet-toolbox/ui/components/ui/secretAuthGate'
import { importOrdinal } from './importOrdinal'
import React, { useState } from 'react'
import { EyeOff, MoreHorizontal, Send, Trash2 } from 'lucide-react-native'
import { itemPreferenceId, setWalletPreference } from '@bsv/expo-wallet-toolbox/core/permissions/walletPreferences'
import { showToast } from '@bsv/expo-wallet-toolbox/ui/components/ui/Toast'
import { BurnCollectibleSheet, SendCollectibleSheet } from '@/components/wallet/collectibles/CollectibleActions'
import type { useCollectibles } from '@/components/wallet/collectibles/useCollectibles'
import { Button, T } from './UI'

type Collection = ReturnType<typeof useCollectibles>

export function HoldingActions({ collection, id, close }: { collection: Collection; id: string; close: () => void }) {
  const [more, expand] = useState(false)
  const [action, choose] = useState<'send' | 'burn'>()
  const { chain, wallet, originator, getInbox, addPending, items } = collection
  // Only live holdings from this deck can be used, never a card from a preview.
  const item = items.find(row => row.outpoint === id)
  if (!item) return null
  const done = (_: unknown, message: { text: string; type: 'success' | 'info' }) => {
    choose(undefined)
    close()
    void collection.reload()
    showToast(message.text, { type: message.type })
  }
  const hide = () => {
    const key = itemPreferenceId(id)
    setWalletPreference('hidden', key, true)
    close()
    showToast('Collectible hidden', {
      type: 'info',
      action: { label: 'Undo', onPress: () => setWalletPreference('hidden', key, false) }
    })
  }
  return (
    <>
      {item.unlock ? (
        <Button primary label="Send" icon={Send} onPress={() => choose('send')} />
      ) : (
        <T>This collectible cannot be transferred from this deck.</T>
      )}
      <Button label={more ? 'Show less' : 'More'} icon={MoreHorizontal} onPress={() => expand(!more)} />
      {more && (
        <>
          <Button label="Hide collectible" icon={EyeOff} onPress={hide} />
          {item.unlock && <Button label="Burn collectible" icon={Trash2} onPress={() => choose('burn')} />}
        </>
      )}
      <SendCollectibleSheet
        item={action === 'send' ? item : null}
        {...{ chain, wallet, originator, getInbox, addPending }}
        onClose={() => choose(undefined)}
        onSent={done}
      />
      <BurnCollectibleSheet
        item={action === 'burn' ? item : null}
        {...{ chain, wallet, originator }}
        onClose={() => choose(undefined)}
        onBurned={done}
      />
    </>
  )
}

export function RestoreOrdinal({ collection, id, close }: { collection: Collection; id: string; close: () => void }) {
  const [busy, wait] = useState(false)
  const [error, fail] = useState(false)
  const running = React.useRef(false)
  const alive = React.useRef(false)
  React.useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  const check = async () => {
    const { chain, wallet, originator } = collection
    if (!wallet || (chain !== 'main' && chain !== 'test') || running.current) return
    const active = getProfilesState().active
    const current = () => alive.current && active === getProfilesState().active
    running.current = true
    wait(true)
    fail(false)
    try {
      if (!(await confirmSecretAuth('Restore collectible into this deck')) || !current()) return
      await importOrdinal(wallet, originator, chain, id, current)
      await collection.reload()
      if (current()) {
        close()
        showToast('Collectible restored. Open it again to send.', { type: 'success' })
      }
    } catch {
      if (current()) fail(true)
    } finally {
      running.current = false
      if (current()) wait(false)
    }
  }
  return (
    <>
      <T>
        Check this output with WhatsOnChain. If this deck owns a supported image inscription, add it here to send. This
        leaves it at the same address. Spending it in either wallet affects both.
      </T>
      <Button
        label={busy ? 'Checking ownership…' : 'Verify and restore collectible'}
        disabled={busy}
        onPress={() => void check()}
      />
      {error && (
        <T accessibilityRole="alert">
          Couldn’t verify an unspent image at this deck’s deposit keys. Check the network and connection, or use the
          original extension.
        </T>
      )}
    </>
  )
}

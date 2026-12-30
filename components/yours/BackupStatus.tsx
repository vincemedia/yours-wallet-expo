import React, { useCallback, useState } from 'react'
import { router, useFocusEffect } from 'expo-router'
import { useWallet } from '@bsv/expo-wallet-toolbox/core/context/WalletContext'
import { getBackupUploadState, type BackupUploadState } from '@bsv/expo-wallet-toolbox/core/backup/status'
import { backupAttestation } from '@bsv/expo-wallet-toolbox/core/services/vault/backupAttestation'
import { KeyRound, ShieldCheck, Cloud } from 'lucide-react-native'
import { Row, Small, T, useColors } from './UI'
import { networkName } from './network'

export function BackupStatus() {
  const { activeProfile, profiles, getBackupPseudonym, selectedNetwork, backupRestore } = useWallet()
  const profile = profiles?.find(p => p.index === activeProfile)
  const id = profile?.identityKey
  const [state, set] = useState<{ at?: number; history: BackupUploadState } | null>()
  const c = useColors()
  useFocusEffect(
    useCallback(() => {
      let active = true
      set(undefined)
      if (!id) {
        set(null)
        return
      }
      void Promise.all([
        backupAttestation.get(id),
        getBackupUploadState(selectedNetwork, getBackupPseudonym(selectedNetwork) ?? '', activeProfile)
      ])
        .then(([record, history]) => {
          if (active) set({ at: record?.at, history })
        })
        .catch(() => {
          if (active) set(null)
        })
      return () => {
        active = false
      }
    }, [id, activeProfile, getBackupPseudonym, selectedNetwork])
  )
  return (
    <>
      <Small>{profile?.name || 'Deck ' + (activeProfile + 1)} · {networkName(selectedNetwork)}</Small>
      <T color={c.muted}>
        Keep each independent wallet’s own backup and paths. Shared decks use the first wallet’s phrase.
      </T>
      <Row
        icon={KeyRound}
        title="Back up this wallet"
        detail={
          state?.at
            ? 'Last recorded · ' + new Date(state.at).toLocaleDateString()
            : state === undefined
              ? 'Checking…'
              : state
                ? 'No backup recorded on this device'
                : 'Backup status unavailable'
        }
        onPress={() => router.push('/auth/mnemonic?flow=backup')}
      />
      <Row
        icon={ShieldCheck}
        title="Check your backup"
        detail="Test your saved words or compatible shares"
        onPress={() => router.push('/backup-check')}
      />
      <Row
        icon={Cloud}
        title="History and wallet files"
        detail={
          !state
            ? 'Import or export wallet data'
            : !state.history.enabled
              ? 'Uploads paused · Import or export data'
              : state.history.uploaded
                ? 'Upload recorded · Import or export data'
                : 'No upload recorded · Import or export data'
        }
        onPress={() => router.push('/wallet-config?section=backup')}
      />
      {backupRestore.phase === 'no-backup' && (
        <T color={c.muted}>No history backup was found. Check your old wallet before relying on this balance.</T>
      )}
      <T color={c.muted}>
        Save your encrypted history too. A phrase alone may miss change outputs.
      </T>
    </>
  )
}

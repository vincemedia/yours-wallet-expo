import React, { useCallback, useState } from 'react'
import { router, useFocusEffect } from 'expo-router'
import { useWallet } from '@bsv/expo-wallet-toolbox/core/context/WalletContext'
import { getBackupUploadState, type BackupUploadState } from '@bsv/expo-wallet-toolbox/core/backup/status'
import { backupAttestation } from '@bsv/expo-wallet-toolbox/core/services/vault/backupAttestation'
import { KeyRound, ShieldCheck, Cloud, LockKeyhole } from 'lucide-react-native'
import { Row, Small, T, useColors } from './UI'
import { networkName } from './network'

export function BackupStatus() {
  const { activeProfile, profiles, getBackupPseudonym, selectedNetwork, backupRestore } = useWallet()
  const id = profiles?.find(p => p.index === activeProfile)?.identityKey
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
      <Small>Recovery · {networkName(selectedNetwork)}</Small>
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
        title="Encrypted history"
        detail={
          !state
            ? 'Check upload status'
            : !state.history.enabled
              ? 'Uploads paused'
              : state.history.uploaded
                ? 'Previous upload recorded · Check status'
                : 'No upload recorded on this device'
        }
        onPress={() => router.push('/wallet-check')}
      />
      {backupRestore.phase === 'no-backup' && (
        <T color={c.muted}>No history backup was found. Check your old wallet before relying on this balance.</T>
      )}
      <T color={c.muted}>
        Keep each independent wallet’s own backup and paths. Shared decks use the first wallet’s phrase. A phrase alone
        may miss change outputs.
      </T>
      <Row
        icon={LockKeyhole}
        title="Device security"
        detail="App lock and payment approval"
        onPress={() => router.push('/settings')}
      />
    </>
  )
}

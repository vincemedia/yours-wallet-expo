import { readBackup } from '@/components/yours/recovery'
import { Discovery } from '@/components/yours/Discovery'
import { wocConfigFor } from '@bsv/expo-wallet-toolbox/core/pay/rails/address'
import * as DocumentPicker from 'expo-document-picker'
import { File } from 'expo-file-system'
import { networkName } from '@/components/yours/network'
import React, { useRef, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  ScrollView,
  TextInput,
  View,
  KeyboardAvoidingView,
  Platform
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { ArrowLeft } from 'lucide-react-native'
import { useWallet } from '@bsv/expo-wallet-toolbox/core/context/WalletContext'
import { useLocalStorage } from '@bsv/expo-wallet-toolbox/core/context/LocalStorageProvider'
import { saveIndependentWallet } from '@/components/yours/independentWallet'
import { getProfilesState } from '@bsv/expo-wallet-toolbox/core/profiles/profileStore'
import { yoursPaths, relayXPath, twetchPath, extensionAddresses } from '@bsv/expo-wallet-toolbox/core/yoursRecovery'
import { confirmSecretAuth } from '@bsv/expo-wallet-toolbox/ui/components/ui/secretAuthGate'
import { useSecureWindow } from '@/utils/secureClipboard'
import { T, Button, dark, font, IconButton, Small, row } from '@/components/yours/UI'
import { Field, Pills } from '@/components/yours/Browse'

export default function ImportWallet() {
  const { selectedNetwork } = useWallet()
  return <ImportForm key={selectedNetwork} />
}

function ImportForm() {
  useSecureWindow(true)
  const {
    activeProfile,
    walletBuilt,
    walletBuilding,
    buildWalletFromMnemonic,
    selectedNetwork,
    profilesSupported,
    switchProfile,
    backupRestore,
    getBackupRestore
  } = useWallet()
  const { createMnemonic, replaceMnemonicMaterial, hasStoredIdentity, getMnemonicMaterial, secretsReady } =
    useLocalStorage()
  const [value, setValue] = useState('')
  const [type, choose] = useState('Extension')
  const woc = wocConfigFor(selectedNetwork)
  const json = value.trim().startsWith('{')
  async function pick() {
    if (lock.current) return
    lock.current = true
    busy(true)
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain'],
        copyToCacheDirectory: false
      })
      if (picked.canceled) return
      const asset = picked.assets[0]
      if (!asset.size || asset.size > 32768) throw Error()
      const contents = await new File(asset.uri).text()
      if (!contents.trim().startsWith('{')) throw Error()
      readBackup(contents)
      change(setValue)(contents)
      choose('Extension')
    } catch {
      warn('Choose a Yours JSON backup with a matching phrase, keys and paths. You can also paste the JSON.')
    } finally {
      lock.current = false
      busy(false)
    }
  }
  const [paths, edit] = useState(yoursPaths)
  const [working, busy] = useState(false)
  const [saved, stored] = useState(false)
  const [preview, show] = useState<ReturnType<typeof extensionAddresses>>()
  const [error, warn] = useState('')
  const lock = useRef(false)
  const persisted = useRef(false)
  // Address review belongs to one network, phrase and derivation path.
  function change<T>(update: (next: T) => void) {
    return (next: T) => {
      show(undefined)
      warn('')
      update(next)
    }
  }
  const source = () =>
    readBackup(
      value,
      type === 'Mobile'
        ? undefined
        : type === 'Custom'
          ? paths
          : {
              ...yoursPaths,
              ...(type === 'RelayX' ? { ordinal: relayXPath } : type === 'Twetch' ? { payment: twetchPath } : {})
            }
    )
  async function restoreHistory() {
    await buildWalletFromMnemonic(undefined, { restoreFromBackup: true })
    if (getBackupRestore().phase === 'failed') {
      warn(
        'Recovery data saved. History restore failed. Check your connection and retry without re-entering the phrase.'
      )
      return
    }
    router.dismissTo('/')
  }
  async function submit() {
    if (lock.current || !secretsReady || walletBuilding) return
    Keyboard.dismiss()
    lock.current = true
    busy(true)
    warn('')
    try {
      if (selectedNetwork !== 'main' && selectedNetwork !== 'test') {
        warn('Select Mainnet or Testnet first.')
        return
      }
      if (saved && !walletBuilt && persisted.current) {
        await restoreHistory()
        return
      }
      let next: ReturnType<typeof readBackup>
      try {
        next = source()
      } catch {
        warn(
          json
            ? 'This backup is incomplete or its keys do not match the phrase and paths. Use the original export with a recovery phrase.'
            : 'Check your word order, spelling and wallet type. Custom paths must start with m.'
        )
        return
      }
      if (next.paths && !preview) {
        show(extensionAddresses(next, selectedNetwork === 'main' ? 'main' : 'test'))
        return
      }
      const existing = await hasStoredIdentity()
      if (existing !== walletBuilt || (existing && !profilesSupported)) throw Error()
      if (existing) {
        if (!(await confirmSecretAuth('Import a separate wallet'))) return
        const profile = await saveIndependentWallet({
          source: next,
          network: selectedNetwork,
          active: activeProfile,
          restore: true,
          read: getMnemonicMaterial,
          replace: replaceMnemonicMaterial,
          saved: () => {
            persisted.current = true
            stored(true)
            setValue('')
          }
        })
        await switchProfile(profile.index)
        if (getProfilesState().active !== profile.index)
          Alert.alert('Wallet saved', 'Open this wallet from Decks to retry the restore.')
      } else {
        const raw = JSON.stringify({ version: 1, root: next, independent: {} })
        if (!(await createMnemonic(raw))) throw Error()
        persisted.current = true
        stored(true)
        setValue('')
        await restoreHistory()
        return
      }
      router.dismissTo('/')
    } catch {
      if (lock.current && persisted.current) {
        warn(
          'Your recovery data was saved, but setup did not finish. Reopen the wallet and check Decks before importing again.'
        )
        return
      }
      warn(
        'Unable to import. Check the phrase, checksum and paths, or unlock the wallet. A phrase already on this device cannot be added twice.'
      )
    } finally {
      busy(false)
      lock.current = false
    }
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: dark.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 16 }}>
          <View style={row}>
            <IconButton icon={ArrowLeft} label="Back" onPress={() => router.back()} disabled={working} />
            <Small>{networkName(selectedNetwork)}</Small>
          </View>
          <T size={28} weight="heavy">
            {walletBuilt ? 'Import independent wallet' : 'Import from Yours extension'}
          </T>
          <T color={dark.muted}>
            Each independent wallet needs its own backup. Shared profiles are derived from the first phrase. Deleting
            the installation’s wallet removes all phrases.
          </T>
          {!json && !working && (
            <Pills
              labels={['Extension', 'RelayX', 'Twetch', 'Custom', ...(walletBuilt ? ['Mobile'] : [])]}
              value={type}
              choose={change(choose)}
            />
          )}
          <Small>
            {json
              ? 'Extension JSON · paths read from backup'
              : type === 'Mobile'
                ? 'Mobile wallet phrase'
                : 'Recovery phrase or Yours backup JSON'}
          </Small>
          <TextInput
            value={value}
            onChangeText={change(setValue)}
            editable={!working && !saved}
            accessibilityLabel="Recovery phrase"
            placeholder="Enter your recovery phrase"
            placeholderTextColor={dark.muted}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            textContentType="none"
            importantForAutofill="noExcludeDescendants"
            spellCheck={false}
            secureTextEntry
            style={{
              padding: 16,
              fontSize: 17,
              fontFamily: font.normal,
              color: dark.text,
              backgroundColor: dark.raised,
              borderRadius: 18
            }}
          />
          {!preview && !saved && <Button disabled={working} label="Open Yours JSON file" onPress={() => void pick()} />}
          {!json &&
            !working &&
            type === 'Custom' &&
            Object.entries(paths).map(([field, path]) => (
              <View key={field} style={{ gap: 6 }}>
                <Small>{field}</Small>
                <Field label={field + ' path'} value={path} onChange={v => change(edit)({ ...paths, [field]: v })} />
              </View>
            ))}
          {preview && (
            <>
              <T weight="bold">Check your addresses</T>
              {woc && (selectedNetwork === 'main' || selectedNetwork === 'test') && (
                <Discovery addresses={preview} woc={woc} network={selectedNetwork} />
              )}
              <T color={dark.muted}>
                This restores your signing identity. Your old coins and collectibles stay in the extension. To move BSV
                later, open Settings → Move from extension.
              </T>
            </>
          )}
          {!!error && <T color="#fdb5ac">{error}</T>}
          {saved && !working && !walletBuilt && getBackupRestore().phase === 'failed' && (
            <Button primary label="Retry history restore" onPress={() => void submit()} />
          )}
          {saved && !working && <Button label="Return to wallet" onPress={() => router.dismissTo('/')} />}
          {working ? (
            <View style={row}>
              <ActivityIndicator color={dark.green} />
              <T>
                {backupRestore.phase === 'restoring'
                  ? 'Restoring history · ' + backupRestore.chunks + ' / ' + backupRestore.total
                  : saved
                    ? 'Opening your wallet…'
                    : 'Checking backup…'}
              </T>
            </View>
          ) : (
            <Button
              primary
              disabled={!value.trim() || saved || !secretsReady || walletBuilding}
              label={preview || (!json && type === 'Mobile') ? 'Restore wallet' : 'Check addresses'}
              onPress={() => void submit()}
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

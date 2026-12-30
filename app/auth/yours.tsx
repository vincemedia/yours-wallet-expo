import { readBackup, extensionExport } from '@/components/yours/recovery'
import { Discovery } from '@/components/yours/Discovery'
import { wocConfigFor } from '@bsv/expo-wallet-toolbox/core/pay/rails/address'
import * as DocumentPicker from 'expo-document-picker'
import { File } from 'expo-file-system'
import { networkName } from '@/components/yours/network'
import React, { useCallback, useRef, useState } from 'react'
import {
  ActivityIndicator,
  BackHandler,
  Switch,
  Alert,
  Keyboard,
  ScrollView,
  TextInput,
  View,
  KeyboardAvoidingView,
  Platform
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { ArrowLeft } from 'lucide-react-native'
import { useWallet } from '@bsv/expo-wallet-toolbox/core/context/WalletContext'
import { useLocalStorage } from '@bsv/expo-wallet-toolbox/core/context/LocalStorageProvider'
import { saveIndependentWallet } from '@/components/yours/independentWallet'
import { getProfilesState } from '@bsv/expo-wallet-toolbox/core/profiles/profileStore'
import { yoursPaths, relayXPath, twetchPath, extensionAddresses } from '@bsv/expo-wallet-toolbox/core/yoursRecovery'
import { confirmSecretAuth } from '@bsv/expo-wallet-toolbox/ui/components/ui/secretAuthGate'
import { useSecureWindow } from '@/utils/secureClipboard'
import { T, Button, useColors, font, IconButton, Small, row } from '@/components/yours/UI'
import { Field } from '@/components/yours/Browse'

export default function ImportWallet() {
  const { selectedNetwork } = useWallet()
  return <ImportForm key={selectedNetwork} />
}

function ImportForm() {
  const c = useColors()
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
  const { source: selected } = useLocalSearchParams<{ source?: string }>()
  const type =
    selected === 'RelayX' || selected === 'Twetch' || selected === 'Custom' || (selected === 'Mobile' && walletBuilt)
      ? selected
      : 'Extension'
  const [sync, setSync] = useState(true)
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
      const backup = readBackup(contents)
      change(setValue)(extensionExport(backup))
      show(extensionAddresses(backup, selectedNetwork === 'test' ? 'test' : 'main'))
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
  useFocusEffect(
    useCallback(() => {
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        if (working) return true
        if (!preview || saved) return false
        show(undefined)
        return true
      })
      return () => back.remove()
    }, [preview, saved, working])
  )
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
      let next: ReturnType<typeof readBackup> & { syncNetwork?: 'main' | 'test' }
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
      if (json && type !== 'Extension') {
        warn('Choose Import from Yours extension to use a JSON backup.')
        return
      }
      if (next.paths && !preview) {
        if (json) setValue(extensionExport(next))
        show(extensionAddresses(next, selectedNetwork === 'main' ? 'main' : 'test'))
        return
      }
      if (next.paths) {
        const reviewed = extensionAddresses(next, selectedNetwork)
        if (
          !preview ||
          !reviewed ||
          reviewed.identity !== preview.identity ||
          reviewed.payment !== preview.payment ||
          reviewed.ordinal !== preview.ordinal
        )
          throw Error()
        // Persist consent only in the authenticated source, scoped to this network.
        if (sync) next = { ...next, syncNetwork: selectedNetwork }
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
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          key={preview ? 'review' : 'entry'}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 20, gap: 16 }}
        >
          <View style={row}>
            <IconButton
              icon={ArrowLeft}
              label="Back"
              onPress={() => (preview && !saved ? show(undefined) : router.back())}
              disabled={working}
            />
            <Small>{networkName(selectedNetwork)}</Small>
          </View>
          <T size={28} weight="heavy">
            {preview
              ? 'Check your addresses'
              : type === 'Extension'
                ? 'Restore Yours wallet'
                : type === 'Custom'
                  ? 'Other wallet'
                  : 'Restore ' + type + ' wallet'}
          </T>
          {walletBuilt && (
            <T color={c.muted}>
              This adds an independent wallet with its own backup. Removing the installation’s wallet removes all its
              phrases.
            </T>
          )}
          {!preview && !saved && (
            <>
              <Small>
                {json
                  ? 'Extension JSON · paths read from backup'
                  : type === 'Mobile'
                    ? 'Mobile wallet phrase'
                    : type === 'Extension'
                      ? 'Recovery phrase or Yours backup JSON'
                      : 'Recovery phrase'}
              </Small>
              <TextInput
                value={value}
                onChangeText={change(setValue)}
                editable={!working && !saved}
                accessibilityLabel="Recovery phrase"
                placeholder="Enter your recovery phrase"
                placeholderTextColor={c.muted}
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
                  color: c.text,
                  backgroundColor: c.raised,
                  borderRadius: 18
                }}
              />
              <T color={c.muted}>
                Enter your words in order, separated by spaces. Check that nobody can see your screen.
              </T>
              {type === 'Extension' && (
                <Button disabled={working} label="Open Yours JSON file" onPress={() => void pick()} />
              )}
              {!json &&
                !working &&
                type === 'Custom' &&
                Object.entries(paths).map(([field, path]) => (
                  <View key={field} style={{ gap: 6 }}>
                    <Small>{field}</Small>
                    <Field
                      label={field + ' path'}
                      value={path}
                      onChange={v => change(edit)({ ...paths, [field]: v })}
                    />
                  </View>
                ))}
            </>
          )}
          {preview && !saved && (
            <>
              {woc && (selectedNetwork === 'main' || selectedNetwork === 'test') && (
                <Discovery addresses={preview} woc={woc} network={selectedNetwork} />
              )}
              <View style={[row, { justifyContent: 'space-between' }]}>
                <T weight="bold" style={{ flex: 1 }}>
                  Find extension collectibles
                </T>
                <Switch
                  value={sync}
                  onValueChange={setSync}
                  disabled={working}
                  accessibilityLabel="Find extension collectibles"
                  trackColor={{ true: c.green }}
                />
              </View>
              <T color={c.muted}>
                {sync
                  ? 'Collection will sign in to 1Sat storage with your wallet identity and check your public addresses. Your words stay on this device. Cards open in view-only mode until you verify ownership of a supported deposit.'
                  : 'You can turn this on later in Collection.'}
              </T>
              <T color={c.muted}>Your old coins stay in the extension. Restoring here does not transfer funds.</T>
            </>
          )}
          {!!error && <T accessibilityRole="alert" color={c.bg === '#010101' ? '#fdb5ac' : '#9d252f'}>{error}</T>}
          {saved && !working && !walletBuilt && getBackupRestore().phase === 'failed' && (
            <Button primary label="Retry history restore" onPress={() => void submit()} />
          )}
          {saved && !working && <Button label="Return to wallet" onPress={() => router.dismissTo('/')} />}
          {working ? (
            <View style={row}>
              <ActivityIndicator color={c.green} />
              <T>
                {backupRestore.phase === 'restoring'
                  ? 'Restoring history · ' + backupRestore.chunks + ' / ' + backupRestore.total
                  : saved
                    ? 'Opening your wallet…'
                    : 'Checking backup…'}
              </T>
            </View>
          ) : (
            !saved && (
              <Button
                primary
                disabled={!value.trim() || saved || !secretsReady || walletBuilding}
                label={preview || (!json && type === 'Mobile') ? 'Restore wallet' : 'Check addresses'}
                onPress={() => void submit()}
              />
            )
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

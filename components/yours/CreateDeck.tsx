import React, { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View, Linking } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ArrowLeft, Check } from 'lucide-react-native'
import { router } from 'expo-router'
import {
  PROFILE_COLORS,
  PROFILE_COLOR_IDS,
  type ProfileColorId
} from '@bsv/expo-wallet-toolbox/core/profiles/profileColors'
import { useWallet } from '@bsv/expo-wallet-toolbox/core/context/WalletContext'
import { T, Small, IconButton, Button, dark, row } from './UI'
import { Field, Pills } from './Browse'
import { networkName } from './network'
import { Bamboo } from './Bamboo'

export type DeckChoice = { name: string; color: ProfileColorId; finish: string }
export function CreateDeck({ create, busy }: { create: (choice: DeckChoice) => void; busy: boolean }) {
  const { selectedNetwork } = useWallet()
  const [name, rename] = useState('')
  const [color, tint] = useState<ProfileColorId>('green')
  const [finish, finishWith] = useState('Gloss')
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: dark.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 22, gap: 14 }}>
          <IconButton icon={ArrowLeft} label="Back" disabled={busy} onPress={() => router.back()} />
          <T size={30} weight="heavy">
            Your first deck
          </T>
          <View
            style={{
              padding: 21,
              borderRadius: 22,
              gap: 10,
              backgroundColor: PROFILE_COLORS[color] + '42',
              borderColor: PROFILE_COLORS[color],
              borderWidth: 1
            }}
          >
            <Bamboo height={32} />
            <T weight="heavy" size={23}>
              {name.trim() || 'My wallet'}
            </T>
            <Small>
              {networkName(selectedNetwork)} · {finish}
            </Small>
          </View>
          <Field label="Deck name" value={name} onChange={v => rename(v.slice(0, 24))} />
          <View style={[row, { flexWrap: 'wrap', gap: 1 }]}>
            {PROFILE_COLOR_IDS.map(id => (
              <Pressable
                key={id}
                accessibilityRole="radio"
                accessibilityLabel={id}
                accessibilityState={{ checked: color === id }}
                onPress={() => tint(id)}
                style={{ width: 42, height: 44, justifyContent: 'center', alignItems: 'center' }}
              >
                <View
                  style={{
                    borderRadius: 18,
                    height: 33,
                    width: 33,
                    backgroundColor: PROFILE_COLORS[id],
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: color === id ? 2 : 0,
                    borderColor: 'white'
                  }}
                >
                  {color === id && <Check size={18} color="white" />}
                </View>
              </Pressable>
            ))}
          </View>
          <Pills labels={['Matte', 'Gloss', 'Metallic']} value={finish} choose={finishWith} />
          <T color={dark.muted}>
            Next, save your recovery phrase offline and check your words. Keep encrypted history backups too. This
            preview is for small amounts only.
          </T>
          <Button
            primary
            label={busy ? 'Creating…' : 'Create and back up'}
            disabled={busy}
            onPress={() => create({ name: name.trim() || 'My wallet', color, finish })}
          />
          <T color={dark.muted}>
            By continuing, you agree to the{' '}
            <T onPress={() => void Linking.openURL('https://mobile.bsvb.tech/privacy.html')}>privacy</T> and{' '}
            <T onPress={() => void Linking.openURL('https://mobile.bsvb.tech/usage.html')}>usage</T> policies.
          </T>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

import { router } from 'expo-router'
import React, { useState } from 'react'
import { Alert, Pressable, View } from 'react-native'
import * as DocumentPicker from 'expo-document-picker'
import { File, Paths } from 'expo-file-system'
import { randomUUID } from 'expo-crypto'
import { Check, Pin, Lock, Image as Picture, Wallet, UserRound, Layers } from 'lucide-react-native'
import { Utils } from '@bsv/sdk'
import { addressNetwork } from '@bsv/expo-wallet-toolbox/core/pay/rails'
import {
  getProfilesState,
  setProfileLayout,
  updateProfile,
  useProfiles
} from '@bsv/expo-wallet-toolbox/core/profiles/profileStore'
import security from '@/stores/securityStore'
import { AlertSettings } from './LiveAlerts'
import { Field, Pills, Gallery } from './Browse'
import { Button, Small, T, Row, row, useColors } from './UI'
import { readIndex } from './market'
import { toggle, type Options } from './preferences'
import type { Deck } from './model'
import { networkName } from './network'

const paints = { Jade: '#22ac71', Sky: '#4389d1', Plum: '#804bad', Amber: '#f6aa36', Rose: '#c44669', Slate: '#4e5867' }
export function DeckStudio({
  options,
  active,
  decks,
  finish,
  saveFinish
}: {
  options: Options
  active: Deck
  decks: Deck[]
  finish: string
  saveFinish: (v: string) => void
}) {
  const c = useColors()
  const { prefs, save } = options
  const profiles = useProfiles()
  const n = Number(active.id)
  const profile = profiles.profiles[n]
  if (!profile || profiles.active !== n) return <T>Changing decks…</T>
  const peers = decks.filter(d => !!d.pinned === !!profile.pinned)
  const index = peers.indexOf(active)
  function move(step: number) {
    if (getProfilesState() !== profiles) return
    const order = decks.map(d => Number(d.id))
    const from = order.indexOf(n),
      to = order.indexOf(Number(peers[index + step].id))
    order.splice(from, 1)
    order.splice(to, 0, n)
    void setProfileLayout({ order, hidden: profiles.hidden }).catch(() => Alert.alert('Deck order unavailable'))
  }
  async function protect() {
    if ((await security.checkAvailability()) !== 'ok')
      return Alert.alert('Set a passcode or enroll biometrics on this device first.')
    if (!(await security.authenticate(profile.protectedDeck ? 'Remove deck lock' : 'Protect this deck'))) return
    if (getProfilesState() === profiles) await updateProfile(n, { protectedDeck: !profile.protectedDeck })
  }
  async function pick() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['image/jpeg', 'image/png', 'image/webp'],
        copyToCacheDirectory: true
      })
      if (result.canceled) return
      const source = new File(result.assets[0].uri)
      if (!source.size || source.size > 5 * 1024 * 1024) throw Error()
      const name =
        'deck-' +
        randomUUID() +
        '.' +
        (result.assets[0].mimeType === 'image/png'
          ? 'png'
          : result.assets[0].mimeType === 'image/webp'
            ? 'webp'
            : 'jpg')
      if (getProfilesState() !== profiles) return
      source.copy(new File(Paths.document, name))
      save({ photo: name, art: undefined })
    } catch {
      Alert.alert('Choose a JPG, WebP or PNG up to 5 MB')
    }
  }
  return (
    <>
      <Small>
        {active.name} · {networkName(profile.network)}
      </Small>
      <T>
        {profile.independent
          ? 'Independent recovery phrase'
          : profile.index === 0
            ? 'Primary recovery phrase'
            : profile.independent === false
              ? 'Shares the primary recovery phrase'
              : 'Recovery type unavailable until next unlock'}
      </T>
      <View style={[row, { justifyContent: 'space-between' }]}>
        {Object.entries(paints).map(([name, value]) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={name}
            accessibilityState={{ selected: prefs.tint === value }}
            key={value}
            onPress={() => save({ tint: value })}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: value,
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            {prefs.tint === value && <Check color="white" />}
          </Pressable>
        ))}
      </View>
      <Pills
        labels={['Solid', 'Stripes', 'Prism']}
        value={prefs.pattern ?? 'Solid'}
        choose={pattern => save({ pattern })}
      />
      <Pills labels={['Matte', 'Gloss', 'Metallic', 'Foil']} value={finish} choose={saveFinish} />
      <Button label="Choose photo from Files" icon={Picture} onPress={() => void pick()} />
      <T color={c.muted} size={13}>
        Photos stay on this device. Choose an owned card below to replace your cover.
      </T>
      {!!active.cards.length && (
        <Gallery
          cards={active.cards}
          open={card => save({ art: card.id, photo: undefined })}
          caption={card => (card.id === prefs.art ? 'Selected' : 'Use as cover')}
        />
      )}
      <Button
        label="Reset artwork"
        onPress={() => {
          save({ photo: undefined, art: undefined, pattern: undefined, tint: undefined })
          saveFinish('Gloss')
        }}
      />
      <Row
        icon={UserRound}
        title="Profile and avatar"
        detail="Name, picture and public identifier"
        onPress={() => router.push('/profile')}
      />
      <Row
        icon={Layers}
        title="Manage all decks"
        detail="Reorder, hide or show decks"
        onPress={() => router.push('/manage-profiles')}
      />
      <Small>Deck order</Small>
      <Row
        title="Pin to top"
        icon={Pin}
        amount={profile.pinned ? 'On' : 'Off'}
        onPress={() => void updateProfile(n, { pinned: !profile.pinned })}
      />
      <View style={row}>
        <Button label="Move up" disabled={index <= 0} onPress={() => move(-1)} />
        <Button label="Move down" disabled={index < 0 || index >= peers.length - 1} onPress={() => move(1)} />
      </View>
      <Row
        title="Require device unlock"
        icon={Lock}
        detail="When opening this deck. Hides previews and excludes this deck from combined totals."
        amount={profile.protectedDeck ? 'On' : 'Off'}
        onPress={() => void protect()}
      />
      {!profile.protectedDeck && (
        <Row
          title="Include in portfolio"
          icon={Wallet}
          detail="Show the last known balance with other included decks on this network."
          amount={prefs.include ? 'On' : 'Off'}
          onPress={() => save({ include: !prefs.include })}
        />
      )}
      <AlertSettings options={options} />
    </>
  )
}

function PublicBalance({
  address,
  network,
  hidden,
  remove
}: {
  address: string
  network: string
  hidden: boolean
  remove: () => void
}) {
  const [value, set] = useState<string>()
  async function lookup() {
    set('Checking…')
    try {
      if (addressNetwork(address) !== network || Utils.fromBase58Check(address).data.length !== 20) throw Error()
      const b = await readIndex('https://api.whatsonchain.com/v1/bsv/' + network + '/address/' + address + '/balance')
      if (!Number.isSafeInteger(b.confirmed) || !Number.isSafeInteger(b.unconfirmed) || b.confirmed < 0) throw Error()
      set(b.confirmed + ' confirmed sats · ' + b.unconfirmed + ' pending change · ' + new Date().toLocaleString())
    } catch {
      set('Balance unavailable')
    }
  }
  return (
    <View style={{ gap: 8 }}>
      <T selectable>{address}</T>
      {value && !hidden && <T>{value}</T>}
      <View style={row}>
        <Button small label="Check balance" disabled={value === 'Checking…' || hidden} onPress={() => void lookup()} />
        <Button small label="Remove" onPress={remove} />
      </View>
    </View>
  )
}
export function Watchlist({
  options: { prefs, save },
  network,
  hidden
}: {
  options: Options
  network: string
  hidden: boolean
}) {
  const [input, edit] = useState('')
  const address = input.trim()
  let valid = false
  try {
    valid = addressNetwork(address) === network && Utils.fromBase58Check(address).data.length === 20
  } catch {}
  return (
    <>
      <Small>{networkName(network)} · Read only</Small>
      <T>Checking a public address shares it with WhatsOnChain. These balances are never added to your wallet.</T>
      <Field label="Public BSV address" value={input} onChange={edit} />
      {!!address && !valid && <T>Enter a valid {networkName(network)} payment address.</T>}
      <Button
        label="Watch address"
        disabled={!valid || prefs.watching.includes(address)}
        onPress={() => {
          save({ watching: toggle(prefs.watching, address) })
          edit('')
        }}
      />
      {prefs.watching.map(a => (
        <PublicBalance
          key={a}
          hidden={hidden}
          address={a}
          network={network}
          remove={() => save({ watching: toggle(prefs.watching, a) })}
        />
      ))}
    </>
  )
}

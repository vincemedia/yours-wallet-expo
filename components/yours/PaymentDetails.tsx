import { usePreferences, preferenceKey } from './preferences'
import { addressNetwork } from '@bsv/expo-wallet-toolbox/core/pay/rails'
import React from 'react'
import { Share, View } from 'react-native'
import { Layers, Share2 } from 'lucide-react-native'
import { useProfiles } from '@bsv/expo-wallet-toolbox/core/profiles/profileStore'
import { visibleProfiles } from '@bsv/expo-wallet-toolbox/core/profiles/profileLayout'
import { useWallet } from '@bsv/expo-wallet-toolbox/core/context/WalletContext'
import { useTheme } from '@bsv/expo-wallet-toolbox/core/theme/ThemeContext'
import { Bamboo } from './Bamboo'
import { Row, Small, T, Button, dark, light, Palette, spread, row, bsv } from './UI'
import { addressRequest, otherDecks } from './paymentReview'
import { networkName } from './network'

export function PaymentHeading({ receive }: { receive: boolean }) {
  const { activeProfile, selectedNetwork } = useWallet()
  const { isDark } = useTheme()
  const c = isDark ? dark : light
  const profile = useProfiles().profiles[activeProfile]
  return (
    <View style={[spread, { marginHorizontal: 18, borderRadius: 18, padding: 13, backgroundColor: c.accent }]}>
      <View style={[row, { flex: 1 }]}>
        <Bamboo height={24} />
        <T color={c.text} weight="bold" numberOfLines={2} style={{ flex: 1 }}>
          {receive ? 'Into ' : 'From '}
          {profile?.name || 'Deck ' + (activeProfile + 1)}
        </T>
      </View>
      <T color={c.green} weight="bold">
        {networkName(selectedNetwork)}
      </T>
    </View>
  )
}

export function DeckRecipients({ pick }: { pick: (key: string, name: string) => void }) {
  const { activeProfile, selectedNetwork } = useWallet()
  const { isDark } = useTheme()
  const state = useProfiles()
  if (state.active !== activeProfile) return null
  const decks = otherDecks(visibleProfiles(state.profiles, state, activeProfile), activeProfile, selectedNetwork)
  if (!decks.length) return null
  return (
    <Palette.Provider value={isDark ? dark : light}>
      <View style={{ gap: 8, marginVertical: 12 }}>
        <Small>Your decks · {networkName(selectedNetwork)}</Small>
        {decks.map(p => {
          const name = p.name || 'Deck ' + (p.index + 1)
          return (
            <Row
              key={p.index}
              icon={Layers}
              title={name}
              detail={'Wallet ID · ' + p.identityKey!.slice(0, 8) + '…' + p.identityKey!.slice(-6)}
              onPress={() => pick(p.identityKey!, name)}
            />
          )
        })}
      </View>
    </Palette.Provider>
  )
}
export function ReviewCosts({ sats, fee }: { sats: number; fee?: number }) {
  const { isDark } = useTheme()
  const c = isDark ? dark : light
  return (
    <View style={{ gap: 7, paddingHorizontal: 18, paddingBottom: 16 }}>
      {fee === undefined ? (
        <T color={c.muted}>Fee unavailable. Check your spendable balance before sending.</T>
      ) : (
        <>
          <View style={[spread, { flexWrap: 'wrap' }]}>
            <T color={c.muted}>Estimated fee</T>
            <T color={c.text}>{fee} sats</T>
          </View>
          <View style={[spread, { flexWrap: 'wrap' }]}>
            <T color={c.text} weight="bold">
              Estimated total
            </T>
            <T color={c.green} weight="bold">
              {bsv((sats + fee) / 1e8)}
            </T>
          </View>
        </>
      )}
    </View>
  )
}
export function ShareRequest({ address, sats }: { address: string; sats?: number }) {
  const { isDark } = useTheme()
  const { selectedNetwork, activeProfile } = useWallet()
  const state = useProfiles()
  const profile = state.profiles[activeProfile]
  const options = usePreferences(
    state.active === activeProfile &&
      profile?.network === selectedNetwork &&
      addressNetwork(address) === selectedNetwork
      ? preferenceKey(selectedNetwork, profile.identityKey)
      : undefined
  )
  const saved = options?.prefs.requests.some(r => r.address === address && r.sats === sats)
  const [failed, set] = React.useState(false)
  const share = async () => {
    try {
      set(false)
      await Share.share({
        message:
          'Yours Wallet · Bitcoin SV · ' +
          networkName(selectedNetwork) +
          (sats ? ' · ' + bsv(sats / 1e8) : '') +
          '\n' +
          addressRequest(address, sats)
      })
    } catch {
      set(true)
    }
  }
  return (
    <Palette.Provider value={isDark ? dark : light}>
      <Button icon={Share2} label={sats ? 'Share payment request' : 'Share BSV address'} onPress={() => void share()} />
      {options && !saved && (
        <Button
          label="Save request"
          onPress={() => options.save({ requests: [{ address, sats, at: Date.now() }, ...options.prefs.requests] })}
        />
      )}
      {saved && <T accessibilityLiveRegion="polite">Saved in Cash</T>}
      {failed && <T accessibilityRole="alert">Sharing unavailable. Copy the address instead.</T>}
    </Palette.Provider>
  )
}

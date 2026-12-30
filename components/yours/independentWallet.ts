import {
  appendProfile,
  getProfilesState,
  updateProfile,
  MAX_PROFILES
} from '@bsv/expo-wallet-toolbox/core/profiles/profileStore'
import { addSource, keysFor, sourcesFor, type Source } from '@bsv/expo-wallet-toolbox/core/yoursRecovery'
import type { AppChain } from '@bsv/expo-wallet-toolbox/core/networks'

// Independent wallets always use their own slot zero. Only public metadata goes into the profile store.
export async function saveIndependentWallet(args: {
  source: Source
  network: AppChain
  active: number
  restore: boolean
  read: () => Promise<string | null | undefined>
  replace: (expected: string, updated: string) => Promise<boolean>
  saved: () => void
}) {
  const state = getProfilesState()
  const index = state.profiles.length
  if (index >= MAX_PROFILES || args.active !== state.active) throw Error('Wallet changed or full')
  const raw = await args.read()
  if (!raw) throw Error('Unlock your wallet')
  const updated = addSource(raw, index, args.source)
  const identityKey = keysFor(sourcesFor(updated), index).identityKey
  if (state.profiles.some(p => !p.deleted && p.identityKey === identityKey)) throw Error('Already added')
  if (getProfilesState().profiles.length !== index || getProfilesState().active !== state.active)
    throw Error('Wallet changed')
  if (!(await args.replace(raw, updated))) throw Error('Unable to save wallet')
  args.saved()
  if (getProfilesState().profiles.length !== index) throw Error('Wallet changed')
  const profile = await appendProfile(args.network, args.restore ? { restorePending: ['test', 'main'] } : undefined)
  await updateProfile(profile.index, { identityKey, name: 'Wallet ' + (index + 1) })
  return { index: profile.index, identityKey }
}

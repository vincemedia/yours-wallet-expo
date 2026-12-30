import { saveIndependentWallet } from '../components/yours/independentWallet'
import {
  __resetProfilesForTests,
  getProfilesState,
  loadProfiles,
  PROFILES_STORAGE_KEY
} from '@bsv/expo-wallet-toolbox/core/profiles/profileStore'
import { recoverMnemonicWallet } from '@bsv/expo-wallet-toolbox/core/mnemonicWallet'
import { keysFor, sourcesFor } from '@bsv/expo-wallet-toolbox/core/yoursRecovery'

const mockStored = new Map<string, string>()
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: async (k: string) => mockStored.get(k) ?? null,
  setItem: async (k: string, v: string) => {
    mockStored.set(k, v)
  }
}))
// Published BIP39 fixtures only.
const first = 'abandon '.repeat(11) + 'about'
const second = 'abandon '.repeat(23) + 'art'
beforeEach(() => {
  mockStored.clear()
  __resetProfilesForTests()
})
function fixture() {
  let raw = first
  const read = async () => raw
  const replace = jest.fn(async (before: string, after: string) => {
    if (raw !== before) return false
    raw = after
    return true
  })
  return {
    source: { words: second },
    active: 0,
    restore: false,
    network: 'test' as const,
    read,
    replace,
    saved: jest.fn()
  }
}
it.each([true, false])('keeps new and restored identities separate across relaunch (restore=%s)', async restore => {
  const args = fixture()
  const profile = await saveIndependentWallet({ ...args, restore })
  const expected = recoverMnemonicWallet(second).identityKey
  expect(profile).toEqual({ index: 1, identityKey: expected })
  expect(args.saved).toHaveBeenCalledTimes(1)
  expect(mockStored.get(PROFILES_STORAGE_KEY)).not.toContain('abandon')
  __resetProfilesForTests()
  await loadProfiles()
  const state = getProfilesState()
  expect(state.profiles[1]).toMatchObject({ identityKey: expected, network: 'test' })
  expect(state.profiles[1].restorePending).toEqual(restore ? ['main', 'test'] : undefined)
  const sources = sourcesFor(await args.read())
  expect(keysFor(sources, 0).identityKey).toBe(recoverMnemonicWallet(first).identityKey)
  expect(keysFor(sources, 1).identityKey).toBe(expected)
  await expect(saveIndependentWallet(args)).rejects.toThrow()
  expect(args.replace).toHaveBeenCalledTimes(1)
})
it('refuses a stale active profile and never appends after a failed secure write', async () => {
  const args = fixture()
  await expect(saveIndependentWallet({ ...args, active: 1 })).rejects.toThrow()
  expect(args.replace).not.toHaveBeenCalled()
  args.replace.mockResolvedValueOnce(false)
  await expect(saveIndependentWallet(args)).rejects.toThrow()
  expect(args.saved).not.toHaveBeenCalled()
  expect(getProfilesState().profiles).toHaveLength(1)
})

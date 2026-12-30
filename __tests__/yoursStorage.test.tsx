import { renderHook, waitFor } from '@testing-library/react-native'
import Provider, { useLocalStorage } from '@bsv/expo-wallet-toolbox/core/context/LocalStorageProvider'

let mockRaw: string | null
let mockActive: number
const mockPut = jest.fn()
jest.mock('@bsv/expo-wallet-toolbox/core/profiles/profileStore', () => ({ getActiveProfileIndex: () => mockActive }))
jest.mock('@bsv/expo-wallet-toolbox/core/context/startupPrewarm', () => ({
  takeStartupSecrets: () => ({ outcome: 'empty' })
}))
jest.mock('@bsv/expo-wallet-toolbox/core/i18n/translations', () => ({ t: (v: string) => v }))
jest.mock('@bsv/expo-wallet-toolbox/core/services/secrets', () => ({
  getUnlockState: () => ({ status: 'unlocked' }),
  subscribeUnlockState: () => () => {},
  isUnlocked: () => true,
  hasAnySecret: async () => !!mockRaw,
  hasSecret: async () => !!mockRaw,
  getSecret: async () => mockRaw,
  putSecret: (...args: unknown[]) => mockPut(...args),
  readLegacySecret: async () => null
}))

const record = (words: string) =>
  JSON.stringify({ version: 1, root: { words }, independent: { 2: { words: 'other' } } })
async function mount() {
  const { result } = renderHook(useLocalStorage, { wrapper: Provider })
  await waitFor(() => expect(result.current.secretsReady).toBe(true))
  return result.current
}
beforeEach(() => {
  mockActive = 0
  mockRaw = 'primary'
  mockPut.mockReset().mockImplementation(async (_kind: string, value: string) => {
    mockRaw = value
    return true
  })
})
it('prevents stale writes, root replacement and overlapping writes from racing independent imports', async () => {
  const storage = await mount()
  expect(await storage.replaceMnemonicMaterial('old', record('old'))).toBe(false)
  expect(await storage.replaceMnemonicMaterial('primary', record('different'))).toBe(false)
  const write = () => storage.replaceMnemonicMaterial('primary', record('primary'))
  expect(await Promise.all([write(), write()])).toEqual([true, false])
  expect(mockPut).toHaveBeenCalledTimes(1)
})
it('blocks all initial creation routes when recovery material already exists', async () => {
  mockRaw = record('primary')
  const storage = await mount()
  expect(await storage.setRecoveredKey('unrelated')).toBe(false)
  expect(await storage.createMnemonic('unrelated')).toBe(false)
  expect(await storage.setMnemonic('unrelated')).toBe(false)
  expect(mockPut).not.toHaveBeenCalled()
})
it('returns only the active phrase for backups and refuses a read spanning a profile switch', async () => {
  mockRaw = record('primary')
  const storage = await mount()
  expect(await storage.getMnemonic()).toBe('primary')
  const pending = storage.getMnemonic()
  mockActive = 2
  expect(await pending).toBeNull()
  expect(await storage.getMnemonic()).toBe('other')
  mockActive = 1
  expect(await storage.getMnemonic()).toBe('primary')
})

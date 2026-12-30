import { act, renderHook, waitFor } from '@testing-library/react-native'
import { keysFor, sourcesFor, yoursPaths } from '@bsv/expo-wallet-toolbox/core/yoursRecovery'
import { useExtensionInventory } from '../components/yours/useExtensionInventory'
import { importedCard } from '../components/yours/extensionInventory'

const mockMaterial = jest.fn()
const mockStorage = jest.fn()
const mockIndex = jest.fn()
const mockConfirm = jest.fn()
jest.mock('@bsv/expo-wallet-toolbox/core/context/LocalStorageProvider', () => ({
  useLocalStorage: () => ({ getMnemonicMaterial: mockMaterial })
}))
jest.mock('@bsv/expo-wallet-toolbox/ui/components/ui/secretAuthGate', () => ({
  confirmSecretAuth: () => mockConfirm()
}))
jest.mock('../components/yours/extensionStorage', () => ({
  readExtensionStorage: (...args: unknown[]) => mockStorage(...args)
}))
jest.mock('../components/yours/market', () => ({
  readIndex: (url: string) => mockIndex(url)
}))

const words = 'abandon '.repeat(11) + 'about'
const raw = JSON.stringify({ version: 1, root: { words, paths: yoursPaths, syncNetwork: 'test' }, independent: {} })
const extensionKey = keysFor(sourcesFor(raw), 0).identityKey
const deposit = 'msmANfZoYyAPzyfTVSRSpbHGPE5Uacdg6G'
const record = (n: number) => ({
  outpoint: 'a'.repeat(64) + '.' + n,
  satoshis: 1,
  tags: ['origin', 'type:image/png', 'name:Card ' + n]
})

it.each([true, false])('populates Collection from storage and deposits after mobile recovery = %s', async mobile => {
  const material = mobile ? words : raw
  const identity = keysFor(sourcesFor(material), 0).identityKey
  mockMaterial.mockResolvedValue(material)
  mockStorage.mockReset().mockResolvedValue({
    cards: [importedCard(record(1), 'test'), importedCard(record(2), 'test')],
    partial: false
  })
  mockIndex
    .mockReset()
    .mockImplementation(async (url: string) =>
      url.includes(deposit) ? [2, 3].map(n => ({ ...record(n), events: ['own:' + deposit, ...record(n).tags] })) : null
    )
  const save = jest.fn()
  type Props = { profile: number; extensionSync?: boolean }
  const hook = renderHook(
    ({ profile, extensionSync }: Props) =>
      useExtensionInventory('deck' + profile, profile, identity, 'test', { save, prefs: { extensionSync } }),
    { initialProps: { profile: 0 } as Props }
  )
  if (mobile) {
    await waitFor(() => expect(hook.result.current?.enabled).toBe(false))
    mockConfirm.mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    await act(async () => {
      await hook.result.current?.toggle()
    })
    expect(save).not.toHaveBeenCalled()
    expect(mockIndex).not.toHaveBeenCalled()
    expect(mockStorage).not.toHaveBeenCalled()
    await act(async () => {
      await hook.result.current?.toggle()
    })
    expect(save).toHaveBeenCalledWith({ extensionSync: true })
    hook.rerender({ profile: 0, extensionSync: true })
  }
  await waitFor(() => expect(hook.result.current?.cards).toHaveLength(3))
  expect(hook.result.current?.loading).toBe(false)
  expect(hook.result.current?.message).toBeUndefined()
  expect(hook.result.current?.cards.map(c => c.name)).toEqual(['Card 1', 'Card 2', 'Card 3'])
  expect(mockStorage.mock.calls[0][1]).toBe(extensionKey)
  expect(mockIndex).toHaveBeenCalledTimes(13)
  mockStorage.mockRejectedValueOnce(Error('offline'))
  act(() => hook.result.current?.retry())
  await waitFor(() => expect(hook.result.current?.message).toContain('incomplete'))
  expect(hook.result.current?.cards.map(c => c.name)).toEqual(['Card 2', 'Card 3'])
  hook.rerender({ profile: 1, extensionSync: true })
  expect(hook.result.current).toBeUndefined()
})

import { networkName } from '@/components/yours/network'

jest.mock('@react-native-async-storage/async-storage', () => ({}))

function loadNetwork(override?: string, harness = false) {
  const host = globalThis as { __YOURS_DEFAULT_CHAIN?: string }
  const previous = host.__YOURS_DEFAULT_CHAIN
  try {
    host.__YOURS_DEFAULT_CHAIN = override
    jest.resetModules()
    if (harness) jest.requireActual('@bsv/expo-wallet-toolbox/core/e2e/mode').setE2eMode('http://localhost')
    const { parseProfilesState } = jest.requireActual('@bsv/expo-wallet-toolbox/core/profiles/profileStore')
    return (saved?: string) =>
      parseProfilesState(saved ? JSON.stringify({ active: 0, profiles: [{ index: 0, network: saved }] }) : null)
        .profiles[0].network
  } finally {
    if (previous === undefined) delete host.__YOURS_DEFAULT_CHAIN
    else host.__YOURS_DEFAULT_CHAIN = previous
  }
}

test('fresh wallets start on mainnet unless the host explicitly requests testnet', () => {
  expect(loadNetwork()()).toBe('main')
  expect(loadNetwork('main')()).toBe('main')
  expect(loadNetwork('test')()).toBe('test')
})

test('upgrading preserves the network saved for a profile', () => {
  expect(loadNetwork()('test')).toBe('test')
  expect(loadNetwork('test')('main')).toBe('main')
})

test('the E2E harness stays on testnet even with a mainnet default or profile', () => {
  const network = loadNetwork('main', true)
  expect(network()).toBe('test')
  expect(network('main')).toBe('test')
})

test('setup and live wallet labels use the full network name', () => {
  expect(networkName('main')).toBe('Mainnet')
  expect(networkName('test')).toBe('Testnet')
  expect(networkName('teratest')).toBe('teratest')
})

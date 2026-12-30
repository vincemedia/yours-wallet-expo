import { keysFor, sourcesFor, yoursPaths, relayXPath, addSource } from '@bsv/expo-wallet-toolbox/core/yoursRecovery'
import {
  addressInventory,
  depositAddresses,
  importedCard,
  mergeInventory,
  storageInventory
} from '../components/yours/extensionInventory'
import { extensionSource } from '../components/yours/extensionSource'

// Published BIP39 fixtures. The deposit addresses were generated with the
// extension's @1sat/actions deriveDepositAddresses and both sync protocols.
const words = 'abandon '.repeat(11) + 'about'
const raw = JSON.stringify({ version: 1, root: { words, paths: yoursPaths, syncNetwork: 'test' }, independent: {} })
const key = (data: string, index = 0) => keysFor(sourcesFor(data), index).identityKey
const signal = new AbortController().signal
const expected = [
  'mxmCuo4dVTeV7KBwxaj6v2KVTb2Vya8njP',
  'mjdeMJfzgvnQ2FQhnaGXcJk2udZL9TYRqS',
  'mn8MqZt7jjYyNCvuX8RWG1nnEdqBXcESmd',
  'mytjpXr8bz89i8YmpXexdxgjAPGZxA5P1m',
  'n3R9QA1FNcyPm7Q2oxidA37yrM3avHv7eS',
  'mjnDqJLNdvDBKxXJpfRXswuhs18qwfnmAR',
  'mtzsYJfXZVQQYKKuGPgV5PDBXC1adR2ksg',
  'n1eYp9cEqifM1yZHh7fiLALFtfNRTtMrhR',
  'mqgptwwCGaq7HfjRBrx7NhLaNoMepUWKtQ',
  'msmANfZoYyAPzyfTVSRSpbHGPE5Uacdg6G'
]
it('matches extension deposits after direct import AND after choosing mobile recovery', async () => {
  const original = key(words)
  expect(original).not.toBe(key(raw))
  expect(extensionSource(words, 0, original, 'test')?.enabled).toBe(false)
  for (const source of [extensionSource(raw, 0, key(raw), 'test'), extensionSource(words, 0, original, 'test', true)]) {
    if (!source?.enabled) throw Error('Missing source')
    expect(source.identityKey).toBe(key(raw))
    expect(await depositAddresses(source.wallet, 'yours', 'test', signal)).toEqual(expected)
    expect('createAction' in source.wallet).toBe(false)
  }
  expect(key(words)).toBe(original)
})
it('never lends an imported identity to a sibling, another network or a mismatched profile', () => {
  expect(extensionSource(raw, 1, key(raw), 'test', true)).toBeUndefined()
  expect(extensionSource(raw, 0, key(raw), 'main')?.enabled).toBe(false)
  expect(extensionSource(raw, 0, key(raw), 'test', false)?.enabled).toBe(false)
  expect(() => extensionSource(raw, 0, key(words), 'test', true)).toThrow()
  const independent = addSource('abandon '.repeat(23) + 'art', 3, {
    words,
    paths: { ...yoursPaths, ordinal: relayXPath }
  })
  const result = extensionSource(independent, 3, key(independent, 3), 'test', true)
  if (!result?.enabled) throw Error()
  expect(result.identityKey).toBe(key(raw))
  const root = extensionSource(raw, 0, key(raw), 'test')
  expect(root?.enabled && root.addresses[0]).not.toBe(result.addresses[0])
})
const owner = expected[4]
const point = 'a'.repeat(64)
const origin = 'b'.repeat(64)
const tags = ['type:image', 'type:image/png', 'origin:' + origin + '_4', 'name:Artwork', 'collection:Art']
const row = (index: number) => ({
  outpoint: point + '.' + index,
  score: 1 + index,
  events: ['own:' + owner, ...tags],
  satoshis: 1
})
it('uses the origin for the image and the current outpoint for ownership, excluding tokens, locks and spends', () => {
  const card = importedCard(row(2), 'test', owner)!
  expect(card).toMatchObject({
    name: 'Artwork',
    id: point + '.2',
    set: 'Art',
    extension: { picture: 'https://testnet.api.1sat.app/content/' + origin + '.4' }
  })
  expect(card.live).toBeUndefined()
  expect(importedCard({ ...row(2), satoshis: 546, tags }, 'test')?.name).toBe('Artwork')
  expect(importedCard({ ...row(2), satoshis: 546 }, 'test', owner)).toBeUndefined()
  expect(() => importedCard(row(2), 'test', 'other')).toThrow()
  for (const tag of ['bsv21:coin', 'type:application/bsv-20', 'type:yours/tag', 'lock:123']) {
    expect(importedCard({ ...row(1), events: [...row(1).events, tag] }, 'test', owner)).toBeUndefined()
  }
  expect(importedCard({ ...row(1), spend: 'spent' }, 'test', owner)).toBeUndefined()
  expect(
    importedCard({ outpoint: point + '_3', satoshis: 1, tags: ['origin', 'type:text/html'] }, 'main')?.extension
  ).toEqual({ origin: point + '.3' })
})
it('merges pages at the inclusive index cursor, handles null and marks failed scans incomplete', async () => {
  const read = jest
    .fn()
    .mockResolvedValueOnce(Array.from({ length: 100 }, (_, i) => row(i)))
    .mockResolvedValueOnce([row(99), row(100)])
  const inventory = await addressInventory(owner, 'test', signal, read)
  expect(inventory.partial).toBe(false)
  expect(inventory.cards).toHaveLength(101)
  expect(read.mock.calls[1][0]).toContain('&from=100')
  expect(await addressInventory(owner, 'test', signal, async () => null)).toEqual({ cards: [], partial: false })
  expect(
    (
      await addressInventory(owner, 'test', signal, async () => {
        throw Error()
      })
    ).partial
  ).toBe(true)
})
it('loads storage-only ordinals and preserves local controls and hidden items when sources overlap', async () => {
  const page = jest.fn(async (offset: number) => ({
    outputs: [{ outpoint: point + '_' + offset, satoshis: 1, tags }],
    totalOutputs: 3
  }))
  const { cards, partial } = await storageInventory('test', signal, page)
  expect(partial).toBe(false)
  expect(cards).toHaveLength(3)
  const local = { ...cards[0], name: 'Local', extension: undefined }
  const inventory = mergeInventory([local], [...cards, importedCard(row(1), 'test', owner)!], [point + '.2'])
  expect(inventory).toEqual([local, cards[1]])
  const abort = new AbortController()
  abort.abort()
  await storageInventory('test', abort.signal, page)
  expect(page).toHaveBeenCalledTimes(3)
})
it('continues past malformed outputs while signaling incomplete results', async () => {
  const page = await addressInventory(owner, 'test', signal, async () => [row(3), {}, row(5)])
  expect(page.partial).toBe(true)
  expect(page.cards.map(c => c.id)).toEqual([point + '.3', point + '.5'])
})

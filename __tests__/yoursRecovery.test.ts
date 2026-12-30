import { legacyAddresses, inspectedSatoshis } from '../components/yours/legacyAddresses'
import { HD, Mnemonic } from '@bsv/sdk'
import { recoverMnemonicWallet } from '@bsv/expo-wallet-toolbox/core/mnemonicWallet'
import {
  sourcesFor,
  sourceAt,
  addSource,
  keysFor,
  readSource,
  extensionAddresses,
  yoursPaths,
  relayXPath,
  twetchPath
} from '@bsv/expo-wallet-toolbox/core/yoursRecovery'

// Public BIP39 fixtures. The expected paths are from yours-org/yours-wallet at ccdd6f4.
const words = 'abandon '.repeat(11) + 'about'
const second = 'abandon '.repeat(23) + 'art'
it('restores extension identity, payment and ordinal addresses on both networks', () => {
  const root = HD.fromSeed(Mnemonic.fromString(words).toSeed())
  const source = readSource(words, yoursPaths)
  const set = sourcesFor(JSON.stringify({ version: 1, root: source, independent: {} }))
  const identity = root.derive("m/0'/236'/0'/0/0").privKey.toPublicKey()
  expect(keysFor(set, 0).identityKey).toEqual(identity.toString())
  for (const chain of ['test', 'main'] as const) {
    expect(extensionAddresses(source, chain)).toEqual({
      identity: identity.toAddress(chain),
      payment: root.derive("m/44'/236'/0'/1/0").privKey.toPublicKey().toAddress(chain),
      ordinal: root.derive("m/44'/236'/1'/0/0").privKey.toPublicKey().toAddress(chain)
    })
  }
})
it('keeps independent roots stable at any slot without changing other profile derivations', () => {
  const extra = readSource(second, yoursPaths)
  const set = sourcesFor(addSource(words, 2, extra))
  expect(sourceAt(set, 2).words === second).toBe(true)
  expect(sourceAt(set, 1).words === words).toBe(true)
  for (const i of [0, 1, 3])
    expect(keysFor(set, i).identityKey).toEqual(recoverMnemonicWallet(words, '', i).identityKey)
  expect(keysFor(set, 2).identityKey).toEqual(keysFor(sourcesFor(addSource(words, 5, extra)), 5).identityKey)
  expect(() => addSource(JSON.stringify(set), 3, extra)).toThrow()
  expect(() => addSource(words, 0, extra)).toThrow()
})
it('accepts custom Yours JSON and rejects a bad checksum or overflowing child number', () => {
  const source = readSource(
    JSON.stringify({
      mnemonic: second,
      payDerivationPath: twetchPath,
      ordDerivationPath: relayXPath,
      identityDerivationPath: 'm'
    })
  )
  expect(source.paths).toEqual({ payment: 'm/0/0', ordinal: "m/44'/236'/0'/2/0", identity: 'm' })
  expect(() => readSource('abandon '.repeat(12))).toThrow()
  expect(() => readSource(words, { ...yoursPaths, ordinal: 'm/2147483648' })).toThrow()
})

it('isolates legacy addresses from siblings and requires a matching active identity', () => {
  const root = readSource(words, yoursPaths)
  const raw = addSource(JSON.stringify({ version: 1, root, independent: {} }), 2, readSource(second, yoursPaths))
  const key = (n: number) => keysFor(sourcesFor(raw), n).identityKey!
  expect(legacyAddresses(raw, 0, key(0), 'test')).toEqual(extensionAddresses(root, 'test'))
  expect(legacyAddresses(raw, 1, key(1), 'test')).toBeUndefined()
  expect(legacyAddresses(raw, 2, key(2), 'main')).toEqual(extensionAddresses(readSource(second, yoursPaths), 'main'))
  expect(() => legacyAddresses(raw, 2, key(0), 'test')).toThrow()
})
it('does not present malformed or duplicate provider outputs as a balance', () => {
  const output = { txid: 'a'.repeat(64), vout: 1, satoshis: 11 }
  expect(inspectedSatoshis([output, { ...output, vout: 2 }])).toBe(22)
  expect(() => inspectedSatoshis([output, output])).toThrow()
  for (const satoshis of [-1, 0.2, NaN, Infinity]) expect(() => inspectedSatoshis([{ ...output, satoshis }])).toThrow()
})

describe('Yours extension migration', () => {
  const { readBackup, extensionExport, indexedCards } = jest.requireActual('../components/yours/recovery')
  const custom = { ...yoursPaths, payment: twetchPath, ordinal: relayXPath }
  it('keeps all paths but discards redundant private keys and unrelated JSON', () => {
    const root = HD.fromSeed(Mnemonic.fromString(words).toSeed())
    const json = {
      mnemonic: words,
      payDerivationPath: custom.payment,
      ordDerivationPath: custom.ordinal,
      identityDerivationPath: custom.identity,
      payPk: root.derive(custom.payment).privKey.toWif(),
      ordPk: root.derive(custom.ordinal).privKey.toWif(),
      identityPk: root.derive(custom.identity).privKey.toWif()
    }
    const source = readBackup(JSON.stringify(json))
    expect(source).toEqual({ words, paths: custom })
    expect(readBackup(extensionExport(source))).toEqual(source)
    expect(extensionExport(source)).not.toContain('Pk')
    for (const field of ['payPk', 'ordPk', 'identityPk'])
      expect(() => readBackup(JSON.stringify({ ...json, [field]: root.privKey.toWif() }))).toThrow()
    expect(() => readBackup(JSON.stringify({ ...json, ordDerivationPath: '' }))).toThrow()
    expect(() => readBackup(JSON.stringify({ payPk: json.payPk }))).toThrow()
  })
  it('keeps mobile and extension phrase recovery distinct', () => {
    expect(readBackup(words).paths).toBeUndefined()
    expect(readBackup(words, yoursPaths).paths).toEqual(yoursPaths)
  })
  it('excludes tokens and locked or spent outputs, rejects duplicate and malformed responses', () => {
    const row = { satoshis: 1, events: ['origin:test', 'name:First'], outpoint: 'a'.repeat(64) + '_1' }
    expect(indexedCards([row])).toEqual(['First'])
    for (const event of ['bsv21:coin', 'type:application/bsv-20', 'lock:5', 'type:application/op-ns'])
      expect(indexedCards([{ ...row, events: [...row.events, event] }])).toEqual([])
    expect(indexedCards([{ ...row, spend: 'spent' }])).toEqual([])
    for (const data of [null, {}, [row, row], [{ ...row, outpoint: '?' }], [{ ...row, satoshis: -1 }]])
      expect(() => indexedCards(data)).toThrow()
  })
})

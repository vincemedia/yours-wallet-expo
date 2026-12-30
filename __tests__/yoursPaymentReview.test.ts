import { PrivateKey, P2PKH, LockingScript, ProtoWallet, Transaction, Spend } from '@bsv/sdk'
import { classifyScan, classifyRecipientInput } from '@bsv/expo-wallet-toolbox/core/pay/rails'
import {
  getFixedPaymentAddress,
  sendToAddress,
  type AddressRailWallet
} from '@bsv/expo-wallet-toolbox/core/pay/rails/address'
import { addressRequest, otherDecks, paymentMatches, validPaymentSats } from '../components/yours/paymentReview'
import { visibleProfiles } from '@bsv/expo-wallet-toolbox/core/profiles/profileLayout'

const recipient = PrivateKey.fromRandom().toPublicKey()
const test = recipient.toAddress('testnet')
const main = recipient.toAddress('mainnet')
it.each([1, 12345, 10000000, 100000001, 2099999999999998])(
  'preserves %s sats for typed and scanned BSV requests',
  sats => {
    for (const [address, network] of [
      [main, 'main'],
      [test, 'test']
    ]) {
      const uri = addressRequest(address, sats)
      const expected = { kind: 'address', address, network, sats }
      expect(classifyRecipientInput(uri)).toEqual(expected)
      expect(classifyScan(uri)).toEqual(expected)
      expect(addressRequest(address)).toBe(address)
    }
  }
)
it('rejects ambiguous requests, excessive precision and the internal send-all instruction', () => {
  for (const amount of [
    '0',
    '-1',
    '1e3',
    '1.000000001',
    '0.001&amount=0.1',
    '20999999.99999999',
    '21000000',
    '1#note'
  ]) {
    const uri = 'bitcoinsv:' + test + '?amount=' + amount
    expect(classifyScan(uri)).toBeNull()
    expect(classifyRecipientInput(uri)).toEqual({ kind: 'invalid_address' })
  }
  for (const bad of [0, -5, 1.3, 2099999999999999, Infinity, NaN]) {
    expect(validPaymentSats(bad)).toBe(false)
    expect(() => addressRequest(test, bad)).toThrow()
  }
  expect(classifyScan('bitcoin:' + test + '?amount=0.1')).not.toHaveProperty('sats')
})
it('requires matching wallet, mounted storage and address network', () => {
  expect(paymentMatches('test', { chain: 'test' }, 'testnet', test)).toBe(true)
  expect(paymentMatches('main', { chain: 'main' }, 'mainnet', main)).toBe(true)
  expect(paymentMatches('test', { chain: 'test' }, 'testnet', main)).toBe(false)
  expect(paymentMatches('main', { chain: 'test' }, 'mainnet', main)).toBe(false)
  expect(paymentMatches('main', { chain: 'main' }, 'testnet')).toBe(false)
  expect(paymentMatches('main', null, 'mainnet', main)).toBe(false)
})
it('only suggests other visible same-network wallets', () => {
  const profiles = Array.from({ length: 6 }, (_, index) => ({
    index,
    network: index === 2 ? 'main' : 'test',
    identityKey: PrivateKey.fromRandom().toPublicKey().toString(),
    deleted: index === 4 ? (true as const) : undefined
  }))
  profiles[5].identityKey = profiles[0].identityKey
  expect(otherDecks(visibleProfiles(profiles, { hidden: [3] }, 0), 0, 'test')).toEqual([profiles[1]])
})
it.each([{}, { txid: 'f'.repeat(64), sendWithResults: [{ status: 'failed' }] }])(
  'never reports a missing or rejected submission as sent',
  async result => {
    const wallet = { createAction: async () => result } as unknown as AddressRailWallet
    expect((await sendToAddress({ wallet, address: test, satoshis: 12345, adminOriginator: 'test' })).sent).toBe(false)
  }
)
it('signs and validates the real address rail output against an offline funding fixture', async () => {
  const key = PrivateKey.fromRandom(),
    lock = new P2PKH()
  const receiver = new ProtoWallet(PrivateKey.fromRandom())
  const address = await getFixedPaymentAddress(receiver, 'test', 'testnet')
  const funding = new Transaction()
  const sourceLock = lock.lock(key.toPublicKey().toAddress('testnet'))
  funding.addOutput({ satoshis: 100000, lockingScript: sourceLock })
  const tx = new Transaction()
  const wallet = {
    createAction: async ({ outputs }: { outputs: { satoshis: number; lockingScript: string }[] }) => {
      const [payment] = outputs
      tx.addInput({ sourceTransaction: funding, sourceOutputIndex: 0, unlockingScriptTemplate: lock.unlock(key) })
      tx.addOutput({ lockingScript: LockingScript.fromHex(payment.lockingScript), satoshis: payment.satoshis })
      tx.addOutput({ lockingScript: sourceLock, satoshis: 100000 - payment.satoshis - 100 })
      await tx.sign()
      return { txid: tx.id('hex') }
    }
  } as unknown as AddressRailWallet
  const result = await sendToAddress({ wallet, adminOriginator: 'test', address, satoshis: 12345 })
  expect(result).toMatchObject({ sent: true, paidSatoshis: 12345 })
  expect(tx.outputs[0].lockingScript.toHex()).toBe(lock.lock(address).toHex())
  expect(tx.outputs[0].satoshis).toBe(12345)
  expect(
    new Spend({
      sourceTXID: funding.id('hex'),
      sourceOutputIndex: 0,
      sourceSatoshis: 100000,
      lockingScript: sourceLock,
      transactionVersion: tx.version,
      otherInputs: [],
      outputs: tx.outputs,
      inputIndex: 0,
      unlockingScript: tx.inputs[0].unlockingScript!,
      inputSequence: tx.inputs[0].sequence ?? 0xffffffff,
      lockTime: tx.lockTime
    }).validate()
  ).toBe(true)
})

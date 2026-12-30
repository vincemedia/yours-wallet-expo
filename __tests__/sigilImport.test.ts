import { LockingScript, UnlockingScript, PrivateKey, ProtoWallet, Transaction, Utils, type WalletInterface } from '@bsv/sdk'
import { relockSigil } from '@bsv/expo-wallet-toolbox/core/collectibles/sigil'
import { toCollectible } from '@bsv/expo-wallet-toolbox/core/collectibles/collectiblesModel'
import { wocFetch } from '@bsv/expo-wallet-toolbox/core/pay/rails/address'
import { importSigil, sigilAddress, twetchCollections } from '../components/wallet/collectibles/sigilImport'
import fox from './fixtures/apuFox1469.json'

jest.mock('@bsv/expo-wallet-toolbox/core/pay/rails/address', () => ({
  ...jest.requireActual('@bsv/expo-wallet-toolbox/core/pay/rails/address'),
  wocFetch: jest.fn()
}))

async function setup() {
  const owner = new ProtoWallet(PrivateKey.fromRandom())
  const wallet = {
    getPublicKey: owner.getPublicKey.bind(owner),
    internalizeAction: jest.fn().mockResolvedValue({ accepted: true })
  } as unknown as WalletInterface
  const address = await sigilAddress(wallet, 'admin', 'main')
  const script = relockSigil(fox.lockingScript, Utils.fromBase58Check(address).data as number[])
  const tx = new Transaction()
  tx.addOutput({ lockingScript: LockingScript.fromHex(fox.lockingScript), satoshis: 546 })
  tx.addOutput({ lockingScript: LockingScript.fromHex(script), satoshis: 546 })
  const id = tx.id('hex')
  const fetch = wocFetch as jest.Mock
  fetch.mockReset().mockResolvedValueOnce({ ok: true, text: async () => Utils.toHex(tx.toAtomicBEEF(true)) })
  return { wallet, id, script, fetch, tx }
}

it('imports just the unspent output locked to the Sigil receive address into the collectibles basket', async () => {
  const { wallet, id, script, fetch } = await setup()
  fetch.mockResolvedValueOnce({
    ok: true,
    json: async () => ({ result: [{ tx_hash: id, tx_pos: 1, isSpentInMempoolTx: false }] })
  })
  await importSigil(wallet, 'admin', 'main', id)
  const { outputs } = (wallet.internalizeAction as jest.Mock).mock.calls[0][0]
  expect(outputs).toMatchObject([
    { outputIndex: 1, protocol: 'basket insertion', insertionRemittance: { basket: 'collectibles' } }
  ])
  const item = toCollectible(
    {
      ...fox,
      lockingScript: script,
      outpoint: `${id}.1`,
      customInstructions: outputs[0].insertionRemittance.customInstructions
    },
    'collectibles'
  )
  expect(item?.unlock).toMatchObject({ counterparty: 'self', keyID: 'receive 1' })
})

it('refuses another owner even in a transaction containing our token', async () => {
  const { wallet, id, fetch } = await setup()
  await expect(importSigil(wallet, 'admin', 'main', id + ':0')).rejects.toThrow(/owned/)
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(wallet.internalizeAction).not.toHaveBeenCalled()
})

it('rejects a token already spent in the mempool', async () => {
  const { wallet, id, fetch } = await setup()
  fetch.mockResolvedValueOnce({
    ok: true,
    json: async () => ({ result: [{ tx_hash: id, tx_pos: 1, isSpentInMempoolTx: true }] })
  })
  await expect(importSigil(wallet, 'admin', 'main', id + ':1')).rejects.toThrow(/spent/)
  expect(wallet.internalizeAction).not.toHaveBeenCalled()
})

it.each([1469, 1470])('checks the indexed outpoint against the selected collection and serial %i', async number => {
  const { wallet, id, fetch } = await setup()
  const contract = '032d07205bb89fc56081925a9cfa6a486a4f32d2620e7c4812a43b79a2c554a7'
  const previous = global.fetch
  global.fetch = jest.fn(async () => ({
    ok: true, json: async () => ({ currentOutpoint: id + ':1', events: [{ kind: 'mint' }] })
  })) as unknown as typeof global.fetch
  try {
    fetch.mockResolvedValueOnce({
      ok: true, json: async () => ({ result: [{ tx_hash: id, tx_pos: 1, isSpentInMempoolTx: false }] })
    })
    const result = importSigil(wallet, 'admin', 'main', { contract, number })
    if (number === 1469) await expect(result).resolves.toBeUndefined()
    else await expect(result).rejects.toThrow(/selected token/)
    expect(wallet.internalizeAction).toHaveBeenCalledTimes(number === 1469 ? 1 : 0)
  } finally { global.fetch = previous }
})

it('loads the public collection picker across pages without sending wallet details', async () => {
  const previous = global.fetch
  const id = 'a'.repeat(64)
  const request = jest.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({
      data: [{ name: 'Invalid', contractAddress: 'invalid' }], nextCursor: 'next/+'
    }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({
      data: [{ name: 'Foxes', contractAddress: id }], nextCursor: null
    }) })
  global.fetch = request
  try {
    const signal = new AbortController().signal
    await expect(twetchCollections(signal)).resolves.toEqual([{ id, name: 'Foxes' }])
    expect(request).toHaveBeenLastCalledWith('https://api.twetch.com/v1/market/collections?cursor=next%2F%2B',
      { credentials: 'omit', redirect: 'error', signal })
  } finally {
    global.fetch = previous
  }
})

it.each(['valid', 'unrelated', 'split', 'changed', 'burn'])('checks a stale Twetch transfer (%s)', async scenario => {
  const { wallet, id, script, fetch, tx } = await setup()
  const next = new Transaction()
  next.addInput({ sourceTransaction: tx, sourceOutputIndex: scenario === 'unrelated' ? 1 : 0 })
  next.inputs[0].unlockingScript = new UnlockingScript()
  next.addOutput({
    lockingScript: LockingScript.fromHex(scenario === 'burn' ? '006a' : script),
    satoshis: scenario === 'changed' ? 547 : 546
  })
  if (scenario === 'split') next.addOutput({ lockingScript: LockingScript.fromHex(script), satoshis: 546 })
  const nextId = next.id('hex')
  fetch.mockResolvedValueOnce({ ok: true, json: async () => ({ txid: nextId }) })
    .mockResolvedValueOnce({ ok: true, text: async () => Utils.toHex(next.toAtomicBEEF(true)) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({
      result: [{ tx_hash: nextId, tx_pos: 0, isSpentInMempoolTx: false }]
    }) })
  const previous = global.fetch
  global.fetch = jest.fn(async () => ({
    ok: true, json: async () => ({ currentOutpoint: id + ':0', events: [{ kind: 'mint' }] })
  })) as unknown as typeof global.fetch
  try {
    const result = importSigil(wallet, 'admin', 'main', {
      contract: '032d07205bb89fc56081925a9cfa6a486a4f32d2620e7c4812a43b79a2c554a7', number: 1469
    })
    if (scenario === 'valid') await expect(result).resolves.toBeUndefined()
    else await expect(result).rejects.toThrow(/transfer/i)
    expect(wallet.internalizeAction).toHaveBeenCalledTimes(scenario === 'valid' ? 1 : 0)
  } finally {
    global.fetch = previous
  }
})

import {
  LockingScript,
  P2PKH,
  PrivateKey,
  ProtoWallet,
  PublicKey,
  Transaction,
  Utils,
  type WalletInterface
} from '@bsv/sdk'
import { wocFetch } from '@bsv/expo-wallet-toolbox/core/pay/rails/address'
import { importOrdinal } from '../components/yours/importOrdinal'
jest.mock('@bsv/expo-wallet-toolbox/core/pay/rails/address', () => ({
  ...jest.requireActual('@bsv/expo-wallet-toolbox/core/pay/rails/address'),
  wocFetch: jest.fn()
}))
async function setup(sats = 1, spent = false, owned = true) {
  const owner = new ProtoWallet(PrivateKey.fromRandom())
  const wallet = {
    getNetwork: async () => ({ network: 'testnet' }),
    getPublicKey: owner.getPublicKey.bind(owner),
    internalizeAction: jest.fn().mockResolvedValue({ accepted: true })
  } as unknown as WalletInterface
  const { publicKey } = await owner.getPublicKey({
    protocolID: [0, 'onesat'],
    keyID: owned ? '1sat 2' : 'another',
    counterparty: 'self',
    forSelf: true
  })
  const lock = new P2PKH().lock(PublicKey.fromString(publicKey).toAddress()).toASM()
  const script = LockingScript.fromASM('OP_0 OP_IF 6f7264 OP_1 696d6167652f706e67 OP_0 89504e47 OP_ENDIF ' + lock)
  const tx = new Transaction()
  tx.addOutput({ lockingScript: script, satoshis: sats })
  const id = tx.id('hex')
  const fetch = wocFetch as jest.Mock
  fetch
    .mockReset()
    .mockResolvedValueOnce({ ok: true, text: async () => Utils.toHex(tx.toAtomicBEEF(true)) })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ result: [{ tx_hash: id, tx_pos: 0, isSpentInMempoolTx: spent }] })
    })
  return { wallet, restore: () => importOrdinal(wallet, 'admin', 'test', id + '.0', () => true) }
}
test('restores a verified testnet deposit without creating a transaction', async () => {
  const { wallet, restore } = await setup()
  await restore()
  const args = (wallet.internalizeAction as jest.Mock).mock.calls[0][0]
  expect(JSON.parse(args.outputs[0].insertionRemittance.customInstructions)).toEqual({
    protocolID: [0, 'onesat'],
    keyID: '1sat 2',
    counterparty: 'self'
  })
})
test.each([
  [2, false, true],
  [1, true, true],
  [1, false, false]
] as const)('rejects unsupported, spent or foreign outputs %s %s %s', async (sats, spent, owned) => {
  const { wallet, restore } = await setup(sats, spent, owned)
  await expect(restore()).rejects.toThrow()
  expect(wallet.internalizeAction).not.toHaveBeenCalled()
})

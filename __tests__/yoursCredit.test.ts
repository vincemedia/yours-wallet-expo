import { Transaction, P2PKH, PrivateKey, UnlockingScript } from '@bsv/sdk'
import { listenForCredits, notifyCredit } from '../components/yours/creditNotice'
import { internalizeIncoming } from '@bsv/expo-wallet-toolbox/core/pay/rails/handle'
import { receiveDirectPayment } from '@bsv/expo-wallet-toolbox/core/directpay/receive'
import { paymentBreakdown, statusLabel } from '../components/yours/receipt'

function fixture() {
  const tx = new Transaction()
  const lockingScript = new P2PKH().lock(PrivateKey.fromRandom().toAddress())
  tx.addInput({ sourceTXID: 'a'.repeat(64), sourceOutputIndex: 0, unlockingScript: new UnlockingScript() })
  tx.addOutput({ satoshis: 15, lockingScript })
  tx.addOutput({ satoshis: 7, lockingScript })
  const payment = {
    messageId: 'credit',
    sender: 'sender',
    token: {
      amount: 99999,
      outputIndex: 1,
      transaction: tx.toAtomicBEEF(true),
      customInstructions: { derivationPrefix: 'prefix', derivationSuffix: 'suffix' }
    }
  }
  return { tx, payment }
}

it('reports a background inbox credit exactly once to the focused wallet and ignores the claimed amount', async () => {
  const { payment } = fixture()
  const wallet = { internalizeAction: jest.fn().mockResolvedValue({ accepted: true }) }
  const sibling = jest.fn(),
    receipt = jest.fn()
  const stop = listenForCredits(wallet, receipt)
  listenForCredits({}, sibling)
  const ack = { acknowledgeMessage: jest.fn().mockResolvedValue({}) }
  await internalizeIncoming(wallet, ack, 'test', payment as never)
  notifyCredit(wallet, payment.token)
  expect(receipt.mock.calls).toEqual([[7]])
  expect(sibling).not.toHaveBeenCalled()
  stop()
  notifyCredit(wallet, { ...payment.token, outputIndex: 0 })
  expect(receipt).toHaveBeenCalledTimes(1)
})
it('announces accepted direct payments even when the receive screen did not read the inbox', async () => {
  const { payment, tx } = fixture()
  const wallet = {}
  const receipt = jest.fn()
  listenForCredits(wallet, receipt)
  const args = {
    wallet,
    originator: 'test',
    payment,
    store: { storage: { getKeyValue: async () => null, setKeyValue: async () => {} }, chain: 'test', identity: 'test' },
    webrtpay: {
      acceptDirectPayment: jest
        .fn()
        .mockResolvedValueOnce({ txid: tx.id('hex'), status: 'duplicate' })
        .mockResolvedValueOnce({ txid: tx.id('hex'), status: 'accepted' })
    }
  }
  await receiveDirectPayment(args as never)
  expect(receipt).not.toHaveBeenCalled()
  await receiveDirectPayment(args as never)
  expect(receipt.mock.calls).toEqual([[7]])
})
it('never announces a rejected credit or malformed transaction', async () => {
  const { payment } = fixture()
  const wallet = { internalizeAction: jest.fn().mockRejectedValue(Error('refused')) }
  const receipt = jest.fn()
  listenForCredits(wallet, receipt)
  await expect(
    internalizeIncoming(wallet, { acknowledgeMessage: jest.fn() }, 'test', payment as never)
  ).rejects.toThrow('refused')
  notifyCredit(wallet, { transaction: [1, 2, 3] })
  expect(receipt).not.toHaveBeenCalled()
})
it('reconciles recipient, change, network fee and debit using the actual local inputs', async () => {
  const { tx } = fixture()
  const wallet = {
    getRawTxOfKnownValidTransaction: async () => tx.toBinary(),
    findTransactions: async () => [{ isOutgoing: true, satoshis: -35, transactionId: 1 }],
    findOutputs: async () => [{ basketId: 1, txid: 'a'.repeat(64), vout: 0, satoshis: 42 }]
  }
  expect(await paymentBreakdown(wallet as never, tx.id('hex'), -35)).toEqual({ sent: 15, fee: 20 })
  expect(await paymentBreakdown(wallet as never, tx.id('hex'), 35)).toBeUndefined()
  expect(await paymentBreakdown(wallet as never, 'b'.repeat(64), -35)).toBeUndefined()
  expect(await paymentBreakdown({ ...wallet, findOutputs: async () => [] } as never, tx.id('hex'), -35)).toBeUndefined()
  expect(statusLabel('unproven')).toBe('Awaiting confirmation')
  expect(statusLabel('failed')).toBe('Failed')
})

import { Transaction } from '@bsv/sdk'
import type { StorageExpoSQLite } from '@bsv/expo-wallet-toolbox/core/storage/StorageExpoSQLite'
type Reader = Pick<StorageExpoSQLite, 'getRawTxOfKnownValidTransaction' | 'findTransactions' | 'findOutputs'>

// Local inputs may be missing after a partial restore. Never invent a fee or
// attribute the cost of a joint transaction to this wallet.
export async function paymentBreakdown(reader: Reader, txid: string, delta: number) {
  if (!Number.isSafeInteger(delta) || delta >= 0) return
  const get = async (id: string) => {
    const bytes = await reader.getRawTxOfKnownValidTransaction(id)
    if (!bytes) return
    const tx = Transaction.fromBinary(bytes)
    return tx.id('hex') === id ? tx : undefined
  }
  const tx = await get(txid)
  if (!tx || tx.inputs.length === 0 || tx.inputs.length > 100) return
  const rows = await reader.findTransactions({ partial: { txid }, noRawTx: true })
  if (rows.length !== 1 || !rows[0].isOutgoing || rows[0].satoshis !== delta) return
  const spent = await reader.findOutputs({ partial: { spentBy: rows[0].transactionId }, noScript: true })
  if (spent.length !== tx.inputs.length) return
  let sum = 0
  for (const input of tx.inputs) {
    const source = spent.find(out => out.txid === input.sourceTXID && out.vout === input.sourceOutputIndex)
    if (!source?.basketId || !Number.isSafeInteger(source.satoshis) || source.satoshis < 0) return
    sum += source.satoshis
  }
  const fee = sum - tx.outputs.reduce((n, out) => n + (out.satoshis ?? NaN), 0)
  const sent = -delta - fee
  if (!Number.isSafeInteger(fee) || fee < 0 || sent <= 0 || !tx.outputs.some(out => out.satoshis === sent)) return
  return { fee, sent }
}

export function statusLabel(status?: string) {
  switch (status) {
    case 'unproven':
      return 'Awaiting confirmation'
    case 'completed':
      return 'Confirmed'
    case 'sending':
      return 'Submitting'
    case 'failed':
      return 'Failed'
    case 'nosend':
      return 'Not broadcast'
    case 'unsigned':
      return 'Awaiting signature'
    default:
      return status
  }
}

import { Validation, type WalletInterface, type ProtoWallet } from '@bsv/sdk'
import { StorageClient } from '@bsv/wallet-toolbox-mobile'
import { storageInventory, type ExtensionChain } from './extensionInventory'

// Use the same authenticated inventory as the extension, without registering
// another active storage provider, changing storage or paying a 402 invoice.
class InventoryReader extends StorageClient {
  constructor(
    wallet: ProtoWallet,
    chain: ExtensionChain,
    private readonly signal: AbortSignal
  ) {
    super(wallet as WalletInterface, chain === 'main' ? 'https://wallet.1sat.app' : 'https://testnet.wallet.1sat.app', {
      authFetchOptions: { requestTimeoutMs: 12000, responseTimeoutMs: 15000 }
    })
  }
  protected override authenticatedFetch(url: string, config: Parameters<StorageClient['authenticatedFetch']>[1]) {
    return super.authenticatedFetch(url, {
      ...config,
      signal: this.signal,
      requireMutualAuth: true,
      allowPayments: false
    })
  }
}

export function readExtensionStorage(
  wallet: ProtoWallet,
  identityKey: string,
  chain: ExtensionChain,
  signal: AbortSignal
) {
  const reader = new InventoryReader(wallet, chain, signal)
  return storageInventory(chain, signal, offset =>
    reader.listOutputs(
      { identityKey },
      Validation.validateListOutputsArgs({ basket: '1sat', limit: 100, offset, includeTags: true })
    )
  )
}

import { readOutputs, storedBalance, tokenTotals } from './storageAmounts'

export async function readExtensionSummary(
  wallet: ProtoWallet,
  identityKey: string,
  chain: ExtensionChain,
  signal: AbortSignal
) {
  const reader = new InventoryReader(wallet, chain, signal)
  const outputs = (basket: string) =>
    readOutputs(
      offset =>
        reader.listOutputs(
          { identityKey },
          Validation.validateListOutputsArgs({
            basket,
            offset,
            limit: 100,
            includeTags: true,
            includeCustomInstructions: basket === 'bsv21'
          })
        ),
      signal
    )
  // Never internalize, pay storage invoices, or combine this with mobile balances.
  const balance = await outputs('default')
    .then(storedBalance)
    .catch(() => undefined)
  const tokens = await outputs('bsv21')
    .then(tokenTotals)
    .catch(() => undefined)
  const history = await reader
    .listActions({ identityKey }, Validation.validateListActionsArgs({ labels: [], limit: 20, offset: 0 }))
    .then(({ actions, totalActions }) => {
      if (!Number.isSafeInteger(totalActions) || actions.length > 20 || actions.length > totalActions) throw Error()
      const rows = actions.map(({ txid, satoshis, isOutgoing }) => {
        if (!/^[0-9a-f]{64}$/i.test(txid) || !Number.isSafeInteger(satoshis) || typeof isOutgoing !== 'boolean')
          throw Error()
        return { txid, sats: Math.abs(satoshis), outgoing: isOutgoing }
      })
      return { rows, totalActions }
    })
    .catch(() => undefined)
  return { balance, tokens, history }
}

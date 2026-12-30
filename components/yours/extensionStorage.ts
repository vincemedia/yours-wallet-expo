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

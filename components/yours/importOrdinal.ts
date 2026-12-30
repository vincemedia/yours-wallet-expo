import { Beef, Hash, Utils, type WalletInterface, type WalletProtocol } from '@bsv/sdk'
import { RECEIVED_BASKET } from '@bsv/expo-wallet-toolbox/core/collectibles/collectiblesModel'
import { RECEIVE_LABEL } from '@bsv/expo-wallet-toolbox/core/collectibles/collectiblesWallet'
import { keyHashOf, parseOrdinal } from '@bsv/expo-wallet-toolbox/core/collectibles/ordinals'
import { parseWocBeefBody, wocConfigFor, wocFetch } from '@bsv/expo-wallet-toolbox/core/pay/rails/address'
import type { ExtensionChain } from './extensionInventory'

type Wallet = Pick<WalletInterface, 'getNetwork' | 'getPublicKey' | 'internalizeAction'>

// Only restore a supported inscription locked to a known deposit key. Never
// accept derivation paths, signing instructions or spend amounts from an index.
export async function importOrdinal(
  wallet: Wallet,
  originator: string,
  chain: ExtensionChain,
  point: string,
  current: () => boolean
) {
  const match = /^([a-f0-9]{64})\.(0|[1-9]\d{0,9})$/.exec(point)
  const woc = wocConfigFor(chain)
  if (!match || !woc || !current()) throw Error('Invalid wallet or outpoint')
  const network = chain === 'main' ? 'mainnet' : 'testnet'
  if ((await wallet.getNetwork({}, originator)).network !== network) throw Error('Wrong network')
  const [, txid, position] = match
  const index = Number(position)
  const base = woc.apiBase + '/v1/bsv/' + woc.segment
  const response = await wocFetch(woc, base + '/tx/' + txid + '/beef')
  const bytes = parseWocBeefBody({ ok: response.ok, text: await response.text() })
  if (!bytes || !current()) throw Error('Transaction unavailable')
  const proof = new Beef()
  proof.mergeBeef(bytes)
  const tx = proof.findAtomicTransaction(txid)
  const output = tx?.outputs[index]
  if (!tx || tx.id('hex') !== txid || output?.satoshis !== 1) throw Error('Not a one-sat output')
  const script = output.lockingScript
  const parsed = parseOrdinal(script.toHex())
  if (!parsed?.pubKeyHash || !/^image\/(png|jpeg|webp|gif|avif)(;|$)/i.test(parsed.contentType))
    throw Error('Unsupported collectible')
  const findOwner = async () => {
    for (const protocol of ['onesat', 'p 1sat']) {
      for (let i = 0; i < 5; i++) {
        if (!current()) throw Error('Wallet changed')
        const key = { protocolID: [0, protocol] as WalletProtocol, keyID: '1sat ' + i, counterparty: 'self' }
        const { publicKey } = await wallet.getPublicKey({ ...key, forSelf: true }, originator)
        if (keyHashOf(publicKey) === parsed.pubKeyHash) return key
      }
    }
    throw Error('Unsupported owner')
  }
  const key = await findOwner()
  const hash = Utils.toHex(Hash.sha256(script.toBinary()).reverse())
  const status = await wocFetch(woc, base + '/script/' + hash + '/unspent/all')
  const rows = status.ok && (await status.json()).result
  if (
    !Array.isArray(rows) ||
    !rows.some(row => row?.tx_hash === txid && row.tx_pos === index && row.isSpentInMempoolTx === false)
  )
    throw Error('Output unavailable')
  if ((await wallet.getNetwork({}, originator)).network !== network || !current()) throw Error('Wallet changed')
  const result = await wallet.internalizeAction(
    {
      tx: tx.toAtomicBEEF(),
      outputs: [
        {
          outputIndex: index,
          protocol: 'basket insertion',
          insertionRemittance: {
            basket: RECEIVED_BASKET,
            customInstructions: JSON.stringify(key),
            tags: ['received']
          }
        }
      ],
      labels: [RECEIVE_LABEL],
      description: 'Restored extension collectible'
    },
    originator
  )
  if (!result.accepted) throw Error('Wallet declined the output')
}

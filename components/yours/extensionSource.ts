import { ProtoWallet } from '@bsv/sdk'
import { hdFromMnemonic, profilePaths } from '@bsv/expo-wallet-toolbox/core/mnemonicWallet'
import { sourcesFor, yoursPaths } from '@bsv/expo-wallet-toolbox/core/yoursRecovery'
import type { ExtensionChain } from './extensionInventory'

// Independent phrases always occupy slot zero of their own root. A shared
// child must never discover or sign in as the parent.
export function extensionSource(
  raw: string,
  profile: number,
  identity: string,
  chain: ExtensionChain,
  preference?: boolean
) {
  const sources = sourcesFor(raw)
  const source = profile === 0 ? sources.root : sources.independent[String(profile)]
  if (!source) return
  const mobile = !source.paths
  const enabled = preference ?? ('syncNetwork' in source && source.syncNetwork === chain && !mobile)
  if (!enabled) return { enabled: false as const, mobile }
  const root = hdFromMnemonic(source.words)
  const derive = (path: string) => (path === 'm' ? root : root.derive(path)).privKey
  const paths = source.paths ?? yoursPaths
  const extension = derive(paths.identity)
  const active = mobile ? derive(profilePaths(0).primary) : extension
  if (active.toPublicKey().toString() !== identity) throw Error('Profile mismatch')
  return {
    enabled: true as const,
    mobile,
    addresses: [paths.ordinal, paths.payment, paths.identity].map(path => derive(path).toPublicKey().toAddress(chain)),
    identityKey: extension.toPublicKey().toString(),
    // Auth and public derivation only. This object cannot create transactions.
    wallet: new ProtoWallet(extension)
  }
}

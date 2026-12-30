import { extensionAddresses, keysFor, sourcesFor } from '@bsv/expo-wallet-toolbox/core/yoursRecovery'

// An ordinary child of a Yours root has a Browser identity. It must never
// inherit the parent's legacy addresses, even while the parent is unlocked.
export function legacyAddresses(raw: string, index: number, identity: string, network: 'test' | 'main') {
  const sources = sourcesFor(raw)
  const source = index === 0 ? sources.root : sources.independent[String(index)]
  if (!source?.paths) return
  if (!identity || keysFor(sources, index).identityKey !== identity) throw Error('Profile mismatch')
  return extensionAddresses(source, network)
}

export function inspectedSatoshis(outputs: { txid: string; vout: number; satoshis: number }[]) {
  const seen = new Set<string>()
  let total = 0
  for (const { txid, vout, satoshis } of outputs) {
    const key = txid.toLowerCase() + ':' + vout
    if (
      !/^[0-9a-f]{64}$/i.test(txid) ||
      !Number.isSafeInteger(vout) ||
      vout < 0 ||
      !Number.isSafeInteger(satoshis) ||
      satoshis < 0 ||
      !Number.isSafeInteger(total + satoshis) ||
      seen.has(key)
    )
      throw Error('Invalid unspent output')
    seen.add(key)
    total += satoshis
  }
  return total
}

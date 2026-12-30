import { PrivateKey } from '@bsv/sdk'
import { hdFromMnemonic } from '@bsv/expo-wallet-toolbox/core/mnemonicWallet'
import { readSource, type Paths, type Source } from '@bsv/expo-wallet-toolbox/core/yoursRecovery'

// Extension files can contain three private keys. Validate locally, discard
// the redundant fields and only retain the phrase and its exact paths.
export function readBackup(value: string, paths?: Paths): Source {
  const raw = value.trim()
  if (raw.length > 32768) throw Error('Unsupported file')
  if (!raw.startsWith('{')) return readSource(raw, paths)
  const data = JSON.parse(raw)
  if (typeof data.mnemonic !== 'string') throw Error('Missing words')
  for (const name of ['payDerivationPath', 'walletDerivationPath', 'ordDerivationPath', 'identityDerivationPath']) {
    if (name in data && (typeof data[name] !== 'string' || !data[name])) throw Error('Missing path')
  }
  if (data.walletDerivationPath && data.payDerivationPath && data.walletDerivationPath !== data.payDerivationPath)
    throw Error('Conflicting paths')
  const source = readSource(raw)
  const root = hdFromMnemonic(source.words)
  const fields = { payPk: 'payment', ordPk: 'ordinal', identityPk: 'identity' } as const
  for (const field of Object.keys(fields) as (keyof typeof fields)[]) {
    if (!(field in data)) continue
    const path = source.paths![fields[field]]
    const derived = (path === 'm' ? root : root.derive(path)).privKey
    if (
      typeof data[field] !== 'string' ||
      PrivateKey.fromWif(data[field]).toPublicKey().toString() !== derived.toPublicKey().toString()
    )
      throw Error('Mismatched export')
  }
  return source
}

export function extensionExport(source: Source) {
  if (!source.paths) throw Error('No extension paths')
  const { payment, ordinal, identity } = source.paths
  return JSON.stringify({
    mnemonic: source.words,
    payDerivationPath: payment,
    ordDerivationPath: ordinal,
    identityDerivationPath: identity
  })
}

export function indexedCards(rows: unknown) {
  if (!Array.isArray(rows) || rows.length > 100) throw Error('Invalid index')
  const ids = new Set<string>()
  const names: string[] = []
  for (const row of rows) {
    if (
      !row ||
      typeof row.outpoint !== 'string' ||
      !/^[a-f0-9]{64}[_:.]\d{1,10}$/i.test(row.outpoint) ||
      ids.has(row.outpoint) ||
      !Number.isSafeInteger(row.satoshis) ||
      row.satoshis < 0
    )
      throw Error('Invalid output')
    ids.add(row.outpoint)
    if (row.satoshis !== 1 || row.spend || !Array.isArray(row.events)) continue
    const events: string[] = row.events.filter((e: unknown) => typeof e === 'string')
    if (
      !events.some(e => e.startsWith('origin:')) ||
      events.some(e => /^(lock:|bsv21:|type:(application\/bsv-20|Token|application\/op-ns)$)/.test(e))
    )
      continue
    const name = events
      .find(e => e.startsWith('name:'))
      ?.slice(5, 69)
      .replace(/[\u202a-\u202e\u2066-\u2069\r\n]/g, '')
      .trim()
    names.push(name || 'Ordinal ' + row.outpoint.slice(0, 10))
  }
  return names
}

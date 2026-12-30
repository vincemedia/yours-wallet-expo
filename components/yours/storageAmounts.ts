import type { WalletOutput } from '@bsv/sdk'
import { inspectedSatoshis } from './legacyAddresses'

type Output = Pick<WalletOutput, 'outpoint' | 'satoshis' | 'customInstructions' | 'tags' | 'spendable'>
const normalized = (id: string) => {
  const match = /^([a-f0-9]{64})[._](0|[1-9]\d{0,9})$/i.exec(id)
  if (!match || Number(match[2]) > 0xffffffff) throw Error('Invalid outpoint')
  return match[1].toLowerCase() + '.' + match[2]
}

export function storedBalance(outputs: Output[]) {
  return inspectedSatoshis(
    outputs.map(row => {
      const [txid, index] = normalized(row.outpoint).split('.')
      if (!row.spendable) throw Error('Unavailable output')
      return { txid, vout: Number(index), satoshis: row.satoshis }
    })
  )
}

export function tokenTotals(outputs: Output[]) {
  const totals = new Map<string, bigint>()
  const seen = new Set<string>()
  for (const row of outputs) {
    if (row.tags?.includes('bsv21:auth')) continue
    const point = normalized(row.outpoint)
    if (seen.has(point)) throw Error('Duplicate token output')
    seen.add(point)
    const metadata = JSON.parse(row.customInstructions || '{}')
    const tag = row.tags?.find(t => /^bsv21:[a-f0-9]{64}[._]\d+$/i.test(t))?.slice(6)
    const id = normalized(metadata.id || tag || (row.tags?.includes('bsv21:deploy') && point))
    if (tag && normalized(tag) !== id) throw Error('Mismatch')
    if (typeof metadata.amt !== 'string' || !/^\d{1,20}$/.test(metadata.amt)) throw Error('Invalid amount')
    totals.set(id, (totals.get(id) ?? 0n) + BigInt(metadata.amt))
  }
  return [...totals].map(([id, units]) => ({ id, units: units.toString() }))
}

export async function readOutputs(
  fetchPage: (offset: number) => Promise<{ outputs: Output[]; totalOutputs: number }>,
  signal: AbortSignal
) {
  const all: Output[] = []
  let total: number | undefined
  while (!signal.aborted) {
    const page = await fetchPage(all.length)
    total ??= page.totalOutputs
    if (
      !Number.isSafeInteger(total) ||
      total < 0 ||
      total > 10000 ||
      page.totalOutputs !== total ||
      page.outputs.length > 100 ||
      all.length + page.outputs.length > total
    )
      throw Error('Inconsistent inventory')
    all.push(...page.outputs)
    if (all.length === total) return all
    if (!page.outputs.length) throw Error('Incomplete inventory')
  }
  throw Error('Cancelled')
}

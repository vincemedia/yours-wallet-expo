import type { Activity } from './model'

type WalletRow = {
  txid: string
  description: string
  status: string
  satoshis: number
  reference?: string
  created_at?: Date | string | number
}
type ReadPage = (offset: number, limit: number) => Promise<{ totalActions: number; actions: WalletRow[] }>
export type HistoryPage = { events: Activity[]; total: number }
export function activityFromRow(a: WalletRow): Activity {
  const at = a.created_at == null ? undefined : new Date(a.created_at)
  const id = a.reference ? 'ref:' + a.reference : a.txid ? 'tx:' + a.txid : undefined
  if (!id || !Number.isSafeInteger(a.satoshis)) throw Error('Missing transaction data')
  return {
    id,
    txid: a.txid || undefined,
    text: a.description || a.txid || 'Pending transaction',
    detail: a.status,
    sats: a.satoshis,
    at: at && Number.isFinite(at.getTime()) ? at.toISOString() : undefined
  }
}

// Read a consistent newest-first prefix. A new arrival during pagination can
// shift offsets. Never present an incomplete export as complete.
export async function readHistory(read: ReadPage, limit: number, active = () => true): Promise<HistoryPage> {
  const events: Activity[] = []
  const seen = new Set<string>()
  let total: number | undefined
  do {
    if (!active()) throw Error('Inactive wallet')
    const count = Math.min(100, limit - events.length)
    const result = await read(events.length, count)
    if (
      !Number.isSafeInteger(result.totalActions) ||
      result.totalActions < 0 ||
      result.actions.length > count ||
      (total !== undefined && result.totalActions !== total)
    )
      throw Error('History changed')
    total = result.totalActions
    if ((!result.actions.length && events.length < total) || events.length + result.actions.length > total)
      throw Error('Incomplete history')
    for (const action of result.actions) {
      const row = activityFromRow(action)
      if (seen.has(row.id)) throw Error('History changed')
      seen.add(row.id)
      events.push(row)
    }
  } while (events.length < Math.min(limit, total))
  return { events, total }
}

export type Snapshot = {
  key: string
  sats?: number
  balanceAt?: number
  balanceError: boolean
  history?: HistoryPage
  historyError: boolean
}
export function snapshot(
  key: string,
  previous: Snapshot | undefined,
  sats: number | null,
  history: HistoryPage | null,
  now: number
): Snapshot {
  const old = previous?.key === key ? previous : undefined
  return {
    key,
    sats: sats ?? old?.sats,
    balanceAt: sats === null ? old?.balanceAt : now,
    balanceError: sats === null,
    history: history ?? old?.history,
    historyError: history === null
  }
}

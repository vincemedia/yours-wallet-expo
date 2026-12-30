import type { Activity } from './model'

export function exportRecords(events: Activity[]) {
  const quote = (value: unknown) => {
    let cell = String(value ?? '')
    if (typeof value === 'string' && /^\s*[=+@-]/.test(cell)) cell = "'" + cell
    return '"' + cell.replace(/"/g, '""') + '"'
  }
  return [
    'Date,Description,Detail,Asset,Amount,Satoshis,Note,Transaction ID,Category,Received asset,Received amount,Quoted BSV',
    ...events.map(e =>
      [
        e.at,
        e.text,
        e.detail,
        e.assetId,
        e.amount,
        e.sats,
        e.note,
        e.txid,
        e.category,
        e.credit?.assetId,
        e.credit?.amount,
        e.quotedBsv
      ]
        .map(quote)
        .join(',')
    )
  ].join('\r\n')
}

// The prototype stores unsigned prices, even on sends. An ask or a bid
// is a quote, so exclude it from both of the cash-flow filters.
export function sampleValue(a: { kind: string; assetId?: string; amount?: number }) {
  const direction = ['buy', 'mint', 'send', 'transfer-out'].includes(a.kind)
    ? -1
    : ['receive', 'sell', 'transfer-in'].includes(a.kind)
      ? 1
      : 0
  if ((a.kind === 'offer' || a.kind === 'listing') && a.amount !== undefined)
    return { direction: 0, quotedBsv: Math.round(a.amount * 1e8) / 1e8 }
  const assetId = a.assetId ?? (a.amount !== undefined ? 'bsv' : undefined)
  const amount = a.amount === undefined ? undefined : a.amount * (direction || 1)
  return {
    assetId,
    amount,
    direction,
    sats: assetId === 'bsv' && amount !== undefined ? Math.round(amount * 1e8) : undefined
  }
}

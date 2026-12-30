import type { Activity, Deck } from './model'

// Use local calendar days, including daylight-saving changes. Pending amounts
// describe ledger activity and may already be included in spendable outputs.
export function cashHistory(events: Activity[], sats: number, now = new Date()) {
  const months = new Map<string, { received: number; spent: number }>()
  const daily = new Map<string, number>()
  const day = (date: Date) =>
    date.getFullYear() +
    '-' +
    String(date.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(date.getDate()).padStart(2, '0')
  let pendingIn = 0,
    pendingOut = 0,
    undated = false
  for (const e of events) {
    if (!e.sats || !['completed', 'sending', 'unproven', 'nosend'].includes(e.detail ?? '')) continue
    if (e.detail !== 'completed') {
      if (e.sats > 0) pendingIn += e.sats
      else pendingOut -= e.sats
    }
    const date = new Date(e.at ?? '')
    if (!Number.isFinite(date.getTime()) || day(date) > day(now)) {
      undated = true
      continue
    }
    const d = day(date),
      month = d.slice(0, 7)
    daily.set(d, (daily.get(d) ?? 0) + e.sats)
    const flow = months.get(month) ?? { received: 0, spent: 0 }
    if (e.sats > 0) flow.received += e.sats
    else flow.spent -= e.sats
    months.set(month, flow)
  }
  const series: number[] = []
  let balance = sats
  for (let age = 0; age < 365; age++) {
    if (!Number.isSafeInteger(balance) || balance < 0) undated = true
    series.unshift(balance / 1e8)
    balance -= daily.get(day(new Date(now.getFullYear(), now.getMonth(), now.getDate() - age))) ?? 0
  }
  return {
    pendingIn,
    pendingOut,
    months: [...months].sort(([a], [b]) => b.localeCompare(a)),
    series: undated ? [] : series
  }
}
export function portfolioDecks(decks: Deck[], network: string) {
  return decks.filter(d => d.network === network && d.include && !d.locked && d.sats !== undefined && !!d.balanceAt)
}
export function fiatValue(sats: number, usd: number | undefined, unit: string, rate?: number) {
  const fx = unit === 'USD' ? 1 : rate
  if (
    !usd ||
    !fx ||
    !Number.isFinite(usd) ||
    !Number.isFinite(fx) ||
    fx <= 0 ||
    usd <= 0 ||
    !['USD', 'EUR', 'GBP', 'CAD', 'JPY'].includes(unit)
  )
    return
  const value = (sats / 1e8) * usd * fx
  return value.toLocaleString('en-US', {
    style: 'currency',
    currency: unit,
    maximumFractionDigits: value > 0 && value < 0.01 ? 8 : 2
  })
}

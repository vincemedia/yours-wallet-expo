// Treat each sample as one day. The last point is always today, including
// after a change of window or an update to the current balance.
export function dayAt(x: number, width: number, length: number) {
  if (width <= 0 || length <= 1) return 0
  return Math.round(Math.max(0, Math.min(1, x / width)) * (length - 1))
}

export function historyPoints(series: number[], width: number) {
  const low = Math.min(...series)
  const span = Math.max(...series) - low
  return series.map((value, i) => ({
    x: 6 + (width - 12) * (series.length === 1 ? 0.5 : i / (series.length - 1)),
    y: span ? 90 - (82 * (value - low)) / span : 49
  }))
}

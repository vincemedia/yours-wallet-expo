import { activityFromRow, readHistory, snapshot } from '../components/yours/liveHistory'
import { exportRecords } from '../components/yours/records'
const rows = Array.from({ length: 237 }, (_, i) => ({
  txid: String(i).padStart(64, '0'),
  status: 'completed',
  description: 'Payment ' + i,
  satoshis: i - 2,
  created_at: '2026-03-04T06:00:00.000Z'
}))
const page = async (offset: number, limit: number) => ({
  totalActions: rows.length,
  actions: rows.slice(offset, offset + limit)
})
it('fetches all pages of activity for filters and dated CSV, including the final partial page', async () => {
  const read = jest.fn(page)
  expect((await readHistory(read, 50)).events).toHaveLength(50)
  const all = await readHistory(read, Infinity)
  expect(read.mock.calls).toEqual([
    [0, 50],
    [0, 100],
    [100, 100],
    [200, 100]
  ])
  expect(all.events).toHaveLength(237)
  const csv = exportRecords(all.events)
  expect(csv.split('\r\n')).toHaveLength(238)
  expect(csv).toContain('2026-03-04T06:00:00.000Z')
  expect(csv).toContain('Payment 236')
})
it('uses a stable reference for a pending transaction that receives a txid', () => {
  const pending = { ...rows[2], reference: 'ref01', txid: '' }
  expect(activityFromRow(pending).id).toBe(activityFromRow({ ...pending, txid: rows[2].txid }).id)
  expect(activityFromRow({ ...rows[1], created_at: 'invalid' }).at).toBeUndefined()
})
it('does not silently publish an incomplete export after interrupted reads or shifting pages', async () => {
  for (const bad of [
    { totalActions: 8, actions: [] },
    { totalActions: 1, actions: rows.slice(0, 2) },
    { totalActions: 2, actions: [rows[0], rows[0]] }
  ]) {
    await expect(readHistory(async () => bad, Infinity)).rejects.toThrow()
  }
  await expect(
    readHistory(
      async (offset, limit) => ({ ...(await page(offset, limit)), totalActions: offset ? 238 : 237 }),
      Infinity
    )
  ).rejects.toThrow()
  await expect(readHistory(page, Infinity, () => false)).rejects.toThrow()
})
it('separates unavailable from zero, and never shows another wallet or network during a failed refresh', async () => {
  const old = snapshot('test:a', undefined, 123, await readHistory(page, 50), 50)
  const failed = snapshot('test:a', old, null, null, 60)
  expect(failed).toMatchObject({ sats: 123, balanceAt: 50, balanceError: true, historyError: true })
  expect(failed.history).toBe(old.history)
  for (const key of ['main:a', 'test:b']) {
    const other = snapshot(key, old, null, null, 60)
    expect(other.sats).toBeUndefined()
    expect(other.history).toBeUndefined()
  }
  expect(snapshot('test:a', failed, 0, { total: 0, events: [] }, 70)).toMatchObject({
    sats: 0,
    balanceAt: 70,
    balanceError: false,
    historyError: false
  })
})

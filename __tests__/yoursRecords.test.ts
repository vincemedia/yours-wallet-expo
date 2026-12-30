import { exportRecords, sampleValue } from '@/components/yours/records'
it('signs sample amounts and separates market quotes from incoming payments', () => {
  expect(sampleValue({ kind: 'send', amount: 0.01, assetId: 'bsv' }).sats).toBe(-1000000)
  expect(sampleValue({ kind: 'mint', amount: 0.1 }).sats).toBe(-10000000)
  expect(sampleValue({ kind: 'receive', amount: 0.1, assetId: 'free' }).sats).toBeUndefined()
  expect(sampleValue({ kind: 'offer', amount: 0.5 }).direction).toBe(0)
  expect(sampleValue({ kind: 'transfer-in' }).direction).toBe(1)
})
it('escapes quotes and possible spreadsheet formulas but preserves numeric debits', () => {
  const text = exportRecords([{ id: 'e', text: '=FORMULA()', note: 'He said "hi", again', amount: -0.1 }])
  expect(text).toContain("'=FORMULA()")
  expect(text).toContain('He said ""hi"", again')
  expect(text).toContain('"-0.1"')
})

it.each(['listing', 'offer'])('keeps a sample %s out of cash flow and exports its quote', kind => {
  const value = sampleValue({ kind, amount: 0.12345678 })
  expect(value).toEqual({ direction: 0, quotedBsv: 0.12345678 })
  const csv = exportRecords([{ ...value, id: 'q', text: kind }])
  expect(csv.split('\r\n')[0]).toMatch(/,Quoted BSV$/)
  expect(csv.split('\r\n')[1]).toMatch(/,"0.12345678"$/)
})

import { readOutputs, storedBalance, tokenTotals } from '../components/yours/storageAmounts'
const id = 'a'.repeat(64) + '.1'
const output = {
  outpoint: id,
  spendable: true,
  satoshis: 12,
  customInstructions: JSON.stringify({ id, amt: '9007199254740993' })
}
test('extension storage keeps payments and token base units exact', () => {
  expect(storedBalance([output])).toBe(12)
  expect(tokenTotals([output, { ...output, outpoint: id + '1' }])).toEqual([{ id, units: '18014398509481986' }])
  expect(() => storedBalance([output, output])).toThrow()
  expect(() => tokenTotals([output, output])).toThrow()
  expect(() => tokenTotals([{ ...output, customInstructions: '{}' }])).toThrow()
  expect(tokenTotals([{ ...output, tags: ['bsv21:auth'] }])).toEqual([])
})
test('unavailable or partial data is not a zero balance', async () => {
  const signal = new AbortController().signal
  await expect(readOutputs(async () => ({ outputs: [], totalOutputs: 2 }), signal)).rejects.toThrow()
  expect(
    await readOutputs(async offset => ({ outputs: [{ ...output, outpoint: id + offset }], totalOutputs: 2 }), signal)
  ).toHaveLength(2)
})

import { cashHistory, fiatValue, portfolioDecks } from '../components/yours/portfolio'
import { parseProfilesState } from '@bsv/expo-wallet-toolbox/core/profiles/profileStore'
import { exportRecords } from '../components/yours/records'
import { preferenceKey } from '../components/yours/preferences'
const row = { id: 'a', text: 'Payment', sats: 45, detail: 'completed', at: new Date(2026, 1, 28, 12).toISOString() }
it('reconstructs daily balances at the month boundary and distinguishes pending transfers', () => {
  const flow = cashHistory(
    [
      row,
      { ...row, detail: 'failed' },
      { ...row, sats: -15, detail: 'sending', at: new Date(2026, 2, 1, 9).toISOString() }
    ],
    30,
    new Date(2026, 2, 1, 12)
  )
  expect(flow.series.slice(-3)).toEqual([0, 45 / 1e8, 30 / 1e8])
  expect(flow.months).toEqual([
    ['2026-03', { received: 0, spent: 15 }],
    ['2026-02', { received: 45, spent: 0 }]
  ])
  expect(flow.pendingOut).toBe(15)
  expect(cashHistory([{ ...row, at: undefined }], 45).series).toEqual([])
})
it('never folds protected, other-network or unsampled wallets into the total', () => {
  const d = { id: '1', name: 'A', cards: [], network: 'main', sats: 1, include: true, balanceAt: 3 }
  expect(
    portfolioDecks(
      [d, { ...d, network: 'test' }, { ...d, locked: true }, { ...d, balanceAt: undefined }, { ...d, include: false }],
      'main'
    )
  ).toEqual([d])
  expect(preferenceKey('test', 'a')).not.toBe(preferenceKey('main', 'a'))
  expect(preferenceKey('test', 'a')).not.toBe(preferenceKey('test', 'b'))
  expect(preferenceKey('main')).toBeUndefined()
})
it('preserves profile protections and independent phrase markers across cold starts', () => {
  const profile = { index: 0, network: 'main', protectedDeck: true, pinned: true, independent: false }
  expect(parseProfilesState(JSON.stringify({ active: 0, profiles: [profile] })).profiles[0]).toMatchObject(profile)
})
it('uses actual rates and keeps categories in CSV', () => {
  expect(fiatValue(100000000, 20, 'EUR', 0.9)).toBe('€18.00')
  expect(fiatValue(50, 20, 'GBP')).toBeUndefined()
  expect(exportRecords([{ ...row, category: 'Collection' }])).toContain('"Collection"')
})

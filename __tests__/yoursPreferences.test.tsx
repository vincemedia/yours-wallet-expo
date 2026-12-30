import { act, renderHook, waitFor } from '@testing-library/react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { usePreferences, preferenceKey } from '../components/yours/preferences'

const mockData = new Map<string, string>()
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (key: string) => mockData.get(key) ?? null),
  setItem: jest.fn(async (key: string, data: string) => {
    mockData.set(key, data)
  })
}))
it('keeps simultaneous consumers consistent and never saves demo preferences or copies them between networks', async () => {
  const live = preferenceKey('main', 'fixture')
  const test = preferenceKey('test', 'fixture')
  const hook = renderHook((key: string | undefined) => [usePreferences(key), usePreferences(key)], {
    initialProps: live
  })
  await waitFor(() => expect(hook.result.current[0]?.prefs.unit).toBe('Auto'))
  expect(hook.result.current[1]).toBe(hook.result.current[0])
  const prior = hook.result.current[0]!
  act(() => {
    prior.save({ unit: 'EUR' })
    prior.save({ opened: ['delivered'] })
  })
  expect(hook.result.current[1]!.prefs).toMatchObject({ unit: 'EUR', opened: ['delivered'] })
  await waitFor(() => expect(JSON.parse(mockData.get(live!)!)).toMatchObject({ unit: 'EUR', opened: ['delivered'] }))
  hook.rerender(test)
  await waitFor(() => expect(hook.result.current[0]?.prefs).toMatchObject({ unit: 'Auto', opened: [] }))
  act(() => prior.save({ unit: 'GBP' }))
  hook.rerender(undefined)
  expect(hook.result.current).toEqual([undefined, undefined])
  expect(AsyncStorage.setItem).toHaveBeenCalledTimes(2)
  hook.rerender(live)
  await waitFor(() => expect(hook.result.current[0]?.prefs.unit).toBe('EUR'))
})

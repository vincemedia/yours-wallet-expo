import React from 'react'
import { AppState, Image, Linking } from 'react-native'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { FeedbackHost } from '@/components/feedback/FeedbackHost'
import { invitation, openFeedback, setScreenshots } from '@/components/feedback/invitation'

const mockPick = jest.fn()
const mockCopy = jest.fn()
let mockCapture: (() => void) | undefined
let mockPath = '/wallet'
jest.mock('react-i18next', () => ({ useTranslation: () => ({ i18n: { language: 'en' } }) }))
jest.mock('@/modules/secure-surface', () => ({
  canPickFeedbackImage: () => true,
  pickFeedbackImage: () => mockPick(),
  copyFeedbackImage: (jpeg: string) => mockCopy(jpeg),
  listenForScreenshot: (fn: () => void) => {
    mockCapture = fn
    return () => {
      mockCapture = undefined
    }
  }
}))
jest.mock('expo-router', () => ({ usePathname: () => mockPath }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 40, bottom: 34 }) }))
jest.mock('mobx-react-lite', () => ({ observer: (fn: unknown) => fn }))
jest.mock('@/stores/securityStore', () => ({ loaded: true }))
jest.mock('@/stores/onboardingStore', () => ({ visible: false }))
jest.mock('@/stores/uiStore', () => ({}))
jest.mock('@/stores/TabStore', () => ({}))
jest.mock('@/shared/constants', () => ({ kNEW_TAB_URL: 'home' }))
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }))
jest.mock('@bsv/expo-wallet-toolbox/core/theme/ThemeContext', () => ({ useTheme: () => ({ colors: {} }) }))
jest.mock('@bsv/expo-wallet-toolbox/ui/components/ui/PermissionSheet', () => ({ usePermissionSheetBusy: () => false }))
jest.mock('@bsv/expo-wallet-toolbox/ui/components/ui/Sheet', () => ({
  __esModule: true,
  default: ({ children }: any) => children
}))
jest.mock('@bsv/expo-wallet-toolbox/ui/components/ui/Button', () => ({
  Button: ({ label, onPress, disabled }: any) => {
    const { Pressable, Text } = require('react-native')
    return (
      <Pressable disabled={disabled} onPress={onPress}>
        <Text>{label}</Text>
      </Pressable>
    )
  }
}))
jest.mock('@/components/settings/SwitchRow', () => ({
  SwitchRow: ({ label, onChange }: any) => {
    const { Text } = require('react-native')
    return <Text onPress={() => onChange(false)}>{label}</Text>
  }
}))

beforeEach(() => {
  jest.clearAllMocks()
  mockPick.mockReset().mockResolvedValue('selectedJPEG')
  mockCopy.mockReset().mockResolvedValue(true)
  mockPath = '/wallet'
  AppState.currentState = 'active'
})
afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
})

it('waits until a quiet return, retires the survey on reaction and lets the user review a public draft', async () => {
  jest.useFakeTimers()
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true)
  mockPath = '/pay'
  const { rerender } = render(<FeedbackHost />)
  await act(async () => {
    await invitation.completed('payment')
    await invitation.completed('request')
  })
  act(() => jest.advanceTimersByTime(6000))
  expect(screen.queryByText('Good')).toBeNull()
  mockPath = '/wallet'
  rerender(<FeedbackHost />)
  await act(async () => {
    jest.advanceTimersByTime(4500)
  })
  expect(screen.getByText('How did your payment request go?')).toBeTruthy()
  fireEvent.press(screen.getByLabelText('Good'))
  expect(screen.getByText('What went well?')).toBeTruthy()
  fireEvent.changeText(
    screen.getByPlaceholderText('What happened, or what would you change?'),
    'The new button is clearer'
  )
  expect(open).not.toHaveBeenCalled()
  await act(async () => {
    fireEvent.press(screen.getByText('Review on GitHub'))
  })
  expect(open).toHaveBeenCalledTimes(1)
  expect(open.mock.calls[0][0]).toContain('https://github.com/vincemedia/yours-wallet-expo/issues/new?')
  expect(screen.getByText('Finish on GitHub')).toBeTruthy()
  fireEvent.press(screen.getByText('Done'))
  await act(async () => {
    await invitation.completed('payment')
    jest.advanceTimersByTime(6000)
  })
  expect(screen.queryByText('Good')).toBeNull()
  act(() => openFeedback())
  expect(screen.getByText('What would you like us to know?')).toBeTruthy()
})

it('keeps screenshot dismissal separate from turning the shortcut off and never shows it on a recovery screen', async () => {
  const { rerender } = render(<FeedbackHost />)
  await act(async () => setScreenshots(true))
  act(() => mockCapture!())
  fireEvent.press(screen.getByLabelText('Dismiss'))
  expect(screen.queryByText('Something to share?')).toBeNull()
  act(() => mockCapture!())
  expect(screen.getByText('Something to share?')).toBeTruthy()
  fireEvent.press(screen.getByText('Ask after screenshots'))
  expect(mockCapture).toBeUndefined()
  mockPath = '/auth/mnemonic'
  rerender(<FeedbackHost />)
  act(() => setScreenshots(true))
  expect(mockCapture).toBeUndefined()
})

const chooseImage = async () => {
  await act(async () => {
    fireEvent.press(screen.getByRole('checkbox', { name: 'Add a screenshot' }))
  })
}
function writeFeedback() {
  fireEvent.changeText(screen.getByPlaceholderText('What happened, or what would you change?'), 'Layout shifted')
}

it('asks before reading a screenshot and copies only on review, keeping the image out of the URL', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true)
  render(<FeedbackHost />)
  await act(async () => setScreenshots(true))
  act(() => mockCapture!())
  fireEvent.press(screen.getByText('Give feedback'))
  writeFeedback()
  expect(screen.getByRole('checkbox', { checked: false })).toBeTruthy()
  expect(mockPick).not.toHaveBeenCalled()
  await chooseImage()
  expect(screen.getByRole('checkbox', { checked: true })).toBeTruthy()
  expect(screen.UNSAFE_getByType(Image).props.source.uri).toBe('data:image/jpeg;base64,selectedJPEG')
  expect(mockCopy).not.toHaveBeenCalled()
  expect(open).not.toHaveBeenCalled()
  await act(async () => {
    fireEvent.press(screen.getByText('Copy image & open GitHub'))
  })
  expect(mockCopy).toHaveBeenCalledWith('selectedJPEG')
  expect(mockCopy.mock.invocationCallOrder[0]).toBeLessThan(open.mock.invocationCallOrder[0])
  expect(open.mock.calls[0][0]).not.toContain('selectedJPEG')
  expect(screen.getByText(/Paste into the GitHub description/)).toBeTruthy()
  fireEvent.press(screen.getByText('Done'))
  act(() => openFeedback())
  expect(screen.getByRole('checkbox', { checked: false })).toBeTruthy()
})

it('allows cancelling, trying again and unchecking before opening a text-only issue', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true)
  render(<FeedbackHost />)
  act(() => openFeedback())
  writeFeedback()
  mockPick.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('unavailable'))
  await chooseImage()
  expect(screen.getByRole('checkbox', { checked: false })).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
  await chooseImage()
  expect(screen.getByText(/Couldn’t open that image/)).toBeTruthy()
  await chooseImage()
  await chooseImage()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.UNSAFE_queryByType(Image)).toBeNull()
  await act(async () => {
    fireEvent.press(screen.getByText('Review on GitHub'))
  })
  expect(open).toHaveBeenCalledTimes(1)
  expect(mockCopy).not.toHaveBeenCalled()
})

it('keeps the draft when the clipboard fails and allows retrying', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true)
  render(<FeedbackHost />)
  act(() => openFeedback())
  await chooseImage()
  fireEvent.press(screen.getByText('Copy image & open GitHub'))
  expect(mockCopy).not.toHaveBeenCalled()
  writeFeedback()
  mockCopy.mockRejectedValueOnce(new Error('clipboard unavailable'))
  await act(async () => {
    fireEvent.press(screen.getByText('Copy image & open GitHub'))
  })
  expect(screen.getByText(/Couldn’t copy the image/)).toBeTruthy()
  expect(open).not.toHaveBeenCalled()
  await act(async () => {
    fireEvent.press(screen.getByText('Copy image & open GitHub'))
  })
  expect(open).toHaveBeenCalledTimes(1)
})

it('discards late picker results if the form closed while the picker was open', async () => {
  let finish!: (jpeg: string) => void
  mockPick.mockReturnValueOnce(
    new Promise(resolve => {
      finish = resolve
    })
  )
  const { rerender } = render(<FeedbackHost />)
  act(() => openFeedback())
  await chooseImage()
  mockPath = '/auth/mnemonic'
  rerender(<FeedbackHost />)
  mockPath = '/wallet'
  rerender(<FeedbackHost />)
  act(() => openFeedback())
  await act(async () => finish('stale'))
  expect(screen.getByRole('checkbox', { checked: false })).toBeTruthy()
  expect(mockCopy).not.toHaveBeenCalled()
})

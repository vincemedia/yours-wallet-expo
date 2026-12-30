import { showAlert } from '@bsv/expo-wallet-toolbox/ui/components/ui/AlertCard'
import { router } from 'expo-router'
import * as Clipboard from 'expo-clipboard'
import tabStore from '@/stores/TabStore'
import { openInBrowser } from '@/components/wallet/messages/openInBrowser'

jest.mock('expo-router', () => ({ router: { navigate: jest.fn() } }))
jest.mock('@bsv/expo-wallet-toolbox/ui/components/ui/AlertCard', () => ({ showAlert: jest.fn() }))
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve()) }))
jest.mock('@/stores/TabStore', () => ({ __esModule: true, default: { raiseLoadingForUrl: jest.fn(), newTab: jest.fn() } }))

const WARNING = 'This address uses letters that look like others. Check it before you open it.'

describe('opening a link from a message', () => {
  const alert = jest.mocked(showAlert)
  beforeEach(() => {
    jest.clearAllMocks()
    alert.mockResolvedValue('cancel')
  })
  const shown = () => alert.mock.calls[0][0].message!

  it('only opens Browser for an explicit open decision', async () => {
    const url = 'https://example.com/collection'
    await openInBrowser(url)
    expect(Clipboard.setStringAsync).not.toHaveBeenCalled()
    alert.mockResolvedValueOnce('copy')
    await openInBrowser(url)
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(url)
    expect(tabStore.newTab).not.toHaveBeenCalled()
    expect(router.navigate).not.toHaveBeenCalled()
    alert.mockResolvedValueOnce('open')
    await openInBrowser(url)
    expect(tabStore.newTab).toHaveBeenCalledWith(url)
    expect(router.navigate).toHaveBeenCalledWith('/browser')
  })

  it('shows the address on its own for an ordinary site', () => {
    openInBrowser('https://paypal.com/login')
    expect(shown()).toBe('paypal.com')
  })

  it('warns when the address is spelt with letters that only look Latin', () => {
    // Cyrillic "раураl": reads as paypal.com
    openInBrowser('https://раураl.com/login')
    expect(shown()).toContain(WARNING)
  })

  it('warns for the same address already in xn-- form', () => {
    openInBrowser('https://xn--pypal-4ve.com/')
    expect(shown()).toBe(`xn--pypal-4ve.com\n\n${WARNING}`)
  })

  it('does not warn for a real single-script international name', () => {
    openInBrowser('https://xn--r8jz45g.jp/')
    expect(shown()).not.toContain(WARNING)
  })

  it('shows nothing for a link that is not a web address', () => {
    openInBrowser('javascript:alert(1)')
    expect(alert).not.toHaveBeenCalled()
  })
})

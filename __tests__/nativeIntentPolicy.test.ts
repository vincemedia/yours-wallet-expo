import { LEGACY_SCHEME } from '@/utils/deepLinkSchemes'
import { classifyNativePath } from '@/utils/nativeIntentPolicy'

const prod = { testLinks: false, dev: false }

describe('which incoming links the app handles', () => {
  it.each([
    ['yours-wallet://quick/pay', 'quick'],
    ['yours-wallet://quick/get-paid', 'quick'],
    ['yours-wallet://copy?code=abc', 'copy'],
    ['yours-wallet://join?w=1&i=2&t=3', 'invite'],
    ['yours-wallet://channel?w=1&c=2', 'invite'],
    ['peerpay:03abc?sats=1', 'peerpay'],
    ['yours-wallet://pair?topic=t', 'pairing'],
    ['bsv-wallet://pair?topic=t', 'pairing'],
    ['https://example.com/a', 'web'],
    ['http://example.com', 'web']
  ])('lets %s through as %s', (url, kind) => {
    expect(classifyNativePath(url, prod)).toBe(kind)
    if (url.startsWith('yours-wallet://')) {
      expect(classifyNativePath(url.replace('yours-wallet://', LEGACY_SCHEME), prod)).toBe(kind)
    }
  })

  it.each([
    'yours-wallet://pay',
    'yours-wallet://vault',
    'yours-wallet://settings',
    'yours-wallet://messages/new',
    'yours-wallet://wallet-access',
    'yours-wallet://quick/copy-link',
    'yours-wallet://quick/unknown',
    'yours-wallet://copy-preview?screen=to',
    'yours-wallet://dev-art',
    'bsv-wallet://vault-transfer',
    '/pay?identityKey=03abc',
    'javascript:alert(1)',
    'file:///etc/passwd',
    '',
    'yours-wallet://joinx?w=1',
    'yours-wallet://pairing'
  ])('sends %s to the Browser', url => {
    expect(classifyNativePath(url, prod)).toBe('other')
  })

  it('has no way in for a path that only looks like a handled one', () => {
    expect(classifyNativePath('yours-wallet://evil/join?w=1', prod)).toBe('other')
    expect(classifyNativePath('xyours-wallet://join?w=1', prod)).toBe('other')
    expect(classifyNativePath(null, prod)).toBe('other')
    expect(classifyNativePath(undefined, prod)).toBe('other')
  })

  it('opens test-only links only in test or development builds', () => {
    expect(classifyNativePath('yours-wallet://copy-preview?screen=to', { testLinks: true, dev: false })).toBe('copy-preview')
    expect(classifyNativePath('yours-wallet://dev-art', { testLinks: false, dev: true })).toBe('dev-art')
    expect(classifyNativePath('yours-wallet://dev-art', { testLinks: true, dev: false })).toBe('dev-art')
    expect(classifyNativePath('yours-wallet://dev-art/more', { testLinks: true, dev: true })).toBe('other')
  })
})

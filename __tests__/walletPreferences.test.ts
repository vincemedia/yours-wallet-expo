import {
  collectionPreferenceId,
  isTrustedRecipient,
  itemPreferenceId,
  outOfViewCollectibles,
  readWalletPreferences,
  recipientId,
  visibleCollectibles
} from '@bsv/expo-wallet-toolbox/core/permissions/walletPreferences'
import { requiresUntrustedAuth } from '@/utils/paymentAuth'
import { APPROVAL_GROUPS, APPROVAL_KINDS } from '@/components/permissions/ApprovalsHistory'
import { KINDS } from '@bsv/expo-wallet-toolbox/core/permissions/requestLog'

jest.mock('@/components/wallet/WalletScreenHeader', () => ({ WalletScreenHeader: () => null }))
jest.mock('@/components/permissions/RecentRequests', () => ({ RecentRequests: () => null }))

const items = [
  { outpoint: 'a.0', collectionId: 'foxes' },
  { outpoint: 'b.0', collectionId: 'foxes' },
  { outpoint: 'c.0', collectionId: 'cards' }
]

describe('wallet preferences', () => {
  it('unreadable data hides nothing and trusts nobody', () => {
    for (const raw of [null, 'not json', '[]', '{"trusted":"x","hidden":[1,null]}']) {
      expect(readWalletPreferences(raw)).toEqual({ hidden: [], spam: [], trusted: [], requireAuthUntrusted: false })
    }
    expect(readWalletPreferences('{"requireAuthUntrusted":"yes"}').requireAuthUntrusted).toBe(false)
  })

  it('hides an item or its whole collection, and lists what is out of view with why', () => {
    const prefs = readWalletPreferences(JSON.stringify({ hidden: [itemPreferenceId('a.0')], spam: [collectionPreferenceId('cards')] }))
    expect(visibleCollectibles(items, prefs).map(i => i.outpoint)).toEqual(['b.0'])
    expect(outOfViewCollectibles(items, prefs)).toEqual([
      { item: items[0], spam: false },
      { item: items[2], spam: true }
    ])
  })

  it('compares identity keys without case and addresses exactly', () => {
    const key = '02' + 'AB'.repeat(32)
    const prefs = readWalletPreferences(JSON.stringify({ trusted: [recipientId(key), '1BoatSLRHtKNngkdXEeobR76b53LETtpyT'] }))
    expect(isTrustedRecipient(key.toLowerCase(), prefs)).toBe(true)
    expect(isTrustedRecipient('1BoatSLRHtKNngkdXEeobR76b53LETtpyT', prefs)).toBe(true)
    expect(isTrustedRecipient('1boatslrhtknngkdxeeobr76b53letTpyT', prefs)).toBe(false)
    expect(isTrustedRecipient(undefined, prefs)).toBe(false)
  })
})

describe('asking before paying people not marked as trusted', () => {
  it('covers the person\'s own sends only, and an unknown recipient counts as untrusted', () => {
    expect(requiresUntrustedAuth({ enabled: true, kind: 'send', recipient: 'x', trusted: false })).toBe(true)
    expect(requiresUntrustedAuth({ enabled: true, kind: 'send', recipient: 'x', trusted: true })).toBe(false)
    expect(requiresUntrustedAuth({ enabled: true, kind: 'send', trusted: true })).toBe(true)
    expect(requiresUntrustedAuth({ enabled: true, kind: 'site-payment', recipient: 'x', trusted: false })).toBe(false)
    expect(requiresUntrustedAuth({ enabled: false, kind: 'send', recipient: 'x', trusted: false })).toBe(false)
  })
})

describe('approvals history filters', () => {
  it('every kind of request is under exactly one filter', () => {
    const covered = Object.values(APPROVAL_KINDS).flat()
    expect([...covered].sort()).toEqual([...KINDS].sort())
    expect(new Set(covered).size).toBe(covered.length)
    expect(APPROVAL_GROUPS[0]).toBe('all')
  })
})

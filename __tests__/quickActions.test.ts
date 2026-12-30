import {
  QUICK_ACTION_IDS,
  __resetQuickActionsForTests,
  isQuickActionId,
  queueQuickAction,
  quickActionFromUrl,
  quickActionRoute,
  quickActionUrl,
  subscribeQueuedQuickActions,
  takeQueuedQuickActions
} from '@/utils/quickActions'

describe('quick actions', () => {
  beforeEach(() => __resetQuickActionsForTests())

  it('reads the widget links', () => {
    expect(quickActionFromUrl('yours-wallet://quick/pay')).toBe('pay')
    expect(quickActionFromUrl('yours-wallet://quick/get-paid')).toBe('get_paid')
    expect(quickActionFromUrl('YOURS-WALLET://quick/Scan/')).toBe('scan')
    expect(quickActionFromUrl('bsv-wallet://quick/wallet?x=1')).toBe('wallet')
  })

  it('ignores anything else, and never lets a link copy the payment link', () => {
    expect(quickActionFromUrl('yours-wallet://quick/copy-link')).toBeNull()
    expect(quickActionFromUrl('yours-wallet://quick/copy_link')).toBeNull()
    expect(quickActionFromUrl('yours-wallet://pair?topic=1')).toBeNull()
    expect(quickActionFromUrl('https://quick/pay')).toBeNull()
    expect(quickActionFromUrl('yours-wallet://quick/pay/extra')).toBeNull()
    expect(quickActionFromUrl('')).toBeNull()
    expect(quickActionFromUrl(undefined)).toBeNull()
  })

  it('round-trips the links the widgets hard-code', () => {
    expect(quickActionUrl('pay')).toBe('yours-wallet://quick/pay')
    expect(quickActionUrl('get_paid')).toBe('yours-wallet://quick/get-paid')
    expect(quickActionUrl('scan')).toBe('yours-wallet://quick/scan')
    for (const id of ['pay', 'get_paid', 'scan', 'wallet'] as const) {
      expect(quickActionFromUrl(quickActionUrl(id))).toBe(id)
    }
  })

  it('routes each action where the balance card does', () => {
    expect(quickActionRoute('pay')).toBe('/pay')
    expect(quickActionRoute('get_paid')).toBe('/pay?direction=get')
    expect(quickActionRoute('scan')).toBe('/pay?cell=pay-nearby')
    expect(quickActionRoute('wallet')).toBe('/wallet')
    expect(quickActionRoute('copy_link')).toBeNull()
  })

  it('knows its ids', () => {
    expect(QUICK_ACTION_IDS).toEqual(['pay', 'get_paid', 'scan', 'copy_link'])
    expect(isQuickActionId('copy_link')).toBe(true)
    expect(isQuickActionId('wallet')).toBe(true)
    expect(isQuickActionId('new_tab')).toBe(false)
  })

  it('queues link actions for the runner, once per delivery', () => {
    const heard = jest.fn()
    const off = subscribeQueuedQuickActions(heard)
    queueQuickAction('pay')
    queueQuickAction('pay')
    queueQuickAction('scan')
    expect(heard).toHaveBeenCalledTimes(2)
    expect(takeQueuedQuickActions()).toEqual(['pay', 'scan'])
    expect(takeQueuedQuickActions()).toEqual([])
    off()
    queueQuickAction('pay')
    expect(heard).toHaveBeenCalledTimes(2)
  })
})

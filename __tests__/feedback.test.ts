import { createInvitation, issueDraft, promptKey } from '../components/feedback/feedback'
function storage() {
  const mem = new Map<string, string>()
  return {
    getItem: (key: string) => mem.get(key) ?? null,
    setItem: (key: string, value: string) => {
      mem.set(key, value)
    },
    mem
  }
}

describe('One invitation per installation', () => {
  it('counts completed tasks across launches and records the invitation before showing it', async () => {
    const store = storage()
    const first = createInvitation(store)
    await first.completed('payment', 1000)
    expect(first.snapshot()).toBeNull()
    const second = createInvitation(store)
    await second.completed('request', 2000)
    const task = second.snapshot()!
    expect(task.task).toBe('request')
    expect(await second.claim(task, 7000)).toBe(true)
    expect(await second.claim(task, 8000)).toBe(false)
    expect([...store.mem.entries()]).toEqual([[promptKey, 'done']])
    const again = createInvitation(store)
    await again.completed('payment')
    expect(again.snapshot()).toBeNull()
  })
  it('retires even before the first task if opened by hand', async () => {
    const store = storage()
    await createInvitation(store).retire()
    const again = createInvitation(store)
    await Promise.all([again.completed('request'), again.completed('payment')])
    expect(again.snapshot()).toBeNull()
  })
  it('discards stale and superseded tasks, and handles two completions in quick succession', async () => {
    const state = createInvitation(storage())
    await Promise.all([state.completed('request', 10), state.completed('payment', 11)])
    const old = state.snapshot()!
    expect(await state.claim(old, 130000)).toBe(false)
    await state.completed('request', 130005)
    expect(await state.claim(old, 130006)).toBe(false)
    expect(await state.claim(state.snapshot()!, 130007)).toBe(true)
  })
  it('never draws an invitation that cannot be remembered', async () => {
    const gate = createInvitation({
      getItem: () => 'used',
      setItem: () => {
        throw new Error('full')
      }
    })
    await gate.completed('request')
    expect(await gate.claim(gate.snapshot()!)).toBe(false)
    expect(gate.snapshot()).toBeNull()
  })
})

describe('Review on GitHub', () => {
  it('opens only the selected repo with text, reaction, version and platform', () => {
    for (const repo of ['yours-wallet', 'bsv-desktop'] as const) {
      const result = issueDraft(repo, 'request', 'bad', 'Slow & hard? #1\nOn Wi-Fi &labels=bug', '1.2', 'iOS')
      const url = new URL(result.url!)
      const path = repo === 'yours-wallet' ? 'vincemedia/yours-wallet-expo' : 'bsv-blockchain/bsv-desktop'
      expect(url.origin + url.pathname).toBe('https://github.com/' + path + '/issues/new')
      expect(url.searchParams.get('title')).toBe('[Requesting a payment] Slow & hard? #1')
      expect(url.searchParams.get('body')).toContain('On Wi-Fi &labels=bug')
      expect(url.searchParams.get('body')).toContain('Needs improvement')
      expect(url.searchParams.has('labels')).toBe(false)
    }
  })
  it('does not send an empty rating, a long URL or common sensitive pastes', () => {
    const draft = (text: string) => issueDraft('yours-wallet', 'screenshot', null, text, '1', 'Android')
    expect(draft('  ').error).toBe('empty')
    expect(draft('🙌'.repeat(700)).error).toBe('long')
    expect(draft('a'.repeat(64)).error).toBe('sensitive')
    expect(draft('password: private').error).toBe('sensitive')
    expect(draft('abandon '.repeat(12)).error).toBe('sensitive')
    expect(draft('The keyboard overlaps the button.').body).toContain('Screenshot feedback')
  })
})

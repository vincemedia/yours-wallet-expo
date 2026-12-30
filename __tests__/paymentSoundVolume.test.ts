import { sounds } from '@bsv/expo-wallet-toolbox/core/hooks/useConfirmationSound'

const mockCreatePlayer = jest.fn(() => ({
  volume: 1, seekTo: jest.fn().mockResolvedValue(undefined), play: jest.fn(), remove: jest.fn()
}))
jest.mock('expo-audio', () => ({
  createAudioPlayer: () => mockCreatePlayer(),
  setAudioModeAsync: jest.fn().mockResolvedValue(undefined)
}))

afterEach(() => {
  sounds.release()
  mockCreatePlayer.mockClear()
})

it.each(['paymentSend', 'paymentReceive', 'vaultDeposit', 'vaultWithdraw'] as const)(
  'uses desktop volume only for payments (%s)', async name => {
    sounds[name]()
    await new Promise(resolve => setTimeout(resolve, 0))
    const player = mockCreatePlayer.mock.results[0].value
    expect(player.volume).toBe(name.startsWith('payment') ? 0.6 : 1)
    expect(player.play).toHaveBeenCalledTimes(1)
  }
)

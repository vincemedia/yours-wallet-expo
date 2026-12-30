import { addressNetwork } from '@bsv/expo-wallet-toolbox/core/pay/rails'
import { storageMatchesNetwork } from '@bsv/expo-wallet-toolbox/core/net/chainMatch'

type Profile = { network: string; index: number; identityKey?: string; deleted?: true }
export function otherDecks<T extends Profile>(profiles: T[], active: number, chain: string) {
  const ownKey = profiles.find(p => p.index === active)?.identityKey
  return profiles.filter(
    p =>
      !p.deleted &&
      p.index !== active &&
      p.network === chain &&
      p.identityKey !== ownKey &&
      /^(02|03)[0-9a-f]{64}$/i.test(p.identityKey ?? '')
  )
}
export function paymentMatches(
  network: string,
  storage: { chain?: string } | null | undefined,
  reported: string,
  address?: string
) {
  const chain = network === 'main' ? 'main' : 'test'
  return (
    storageMatchesNetwork(storage, network) &&
    reported === chain + 'net' &&
    (address === undefined || addressNetwork(address) === chain)
  )
}
// The toolbox reserves this value for the internal Send Max instruction.
// A scanned or pasted amount must never be treated as that instruction.
export function validPaymentSats(sats: number) {
  return Number.isSafeInteger(sats) && sats > 0 && sats < 2099999999999999
}
export function addressRequest(address: string, sats?: number) {
  if (!addressNetwork(address)) throw Error('Invalid payment address')
  if (sats === undefined) return address
  if (!validPaymentSats(sats)) throw Error('Invalid amount')
  return 'bitcoinsv:' + address + '?amount=' + Math.floor(sats / 1e8) + '.' + String(sats % 1e8).padStart(8, '0')
}

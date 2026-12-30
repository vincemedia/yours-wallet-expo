export function networkName(network: string): string {
  if (network === 'main') return 'Mainnet'
  if (network === 'test') return 'Testnet'
  return network
}

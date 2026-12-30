// Only emit Yours Wallet links. Keep existing codes and BSV Wallet pairing links readable.
export const LEGACY_SCHEME = 'bsv-browser://'
export const PAIRING_SCHEMES = ['yours-wallet://', 'bsv-wallet://', LEGACY_SCHEME] as const

export function normalizeWalletLink(url: string): string {
  return url.toLowerCase().startsWith(LEGACY_SCHEME) ? PAIRING_SCHEMES[0] + url.slice(LEGACY_SCHEME.length) : url
}

// The desktop copy and workspace parsers are shared verbatim with the desktop client.
// Translate the link prefix only, keeping the original payload and signatures intact.
export function desktopWalletLink(text: string): string {
  return text.replace(/yours-wallet:\/\/(?=(?:join|channel|copy)\?)/i, LEGACY_SCHEME)
}

export const pairingSchemeOf = (url: string): string | undefined => {
  const lower = url.toLowerCase()
  return PAIRING_SCHEMES.find(scheme => lower.startsWith(scheme) && /^pair(?:[?/#]|$)/.test(lower.slice(scheme.length)))
}

export const isInviteLinkUrl = (url: string | null | undefined): boolean =>
  /^yours-wallet:\/\/(join|channel)\?/i.test(normalizeWalletLink(url ?? ''))

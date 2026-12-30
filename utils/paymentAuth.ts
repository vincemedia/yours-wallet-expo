/**
 * Face ID for payments: which payments need a fresh authentication.
 * Pure, so the decision is tested on its own (__tests__/paymentAuth.test.ts);
 * the setting lives in stores/securityStore.ts.
 */

/** "For payments over" presets, in satoshis. 0 = every payment. */
export const PAYMENT_AUTH_THRESHOLDS = [0, 1_000, 10_000, 100_000] as const
export type PaymentAuthThreshold = (typeof PAYMENT_AUTH_THRESHOLDS)[number]

export const DEFAULT_PAYMENT_AUTH_THRESHOLD: PaymentAuthThreshold = 10_000

export function isPaymentAuthThreshold(value: unknown): value is PaymentAuthThreshold {
  return typeof value === 'number' && (PAYMENT_AUTH_THRESHOLDS as readonly number[]).includes(value)
}

/**
 * True when the payment must pass Face ID first: the setting is on and the
 * amount is at or over the threshold. An amount that is not a finite number
 * is treated as large (fail closed).
 */
/**
 * "Ask before paying people I haven't trusted": true when the setting is on and this is the
 * person's own send to someone not marked as trusted. A send with no known recipient counts
 * as untrusted (fail closed). Site payments are not covered: they have their own approval.
 */
export function requiresUntrustedAuth(opts: { enabled: boolean; kind: string; recipient?: string; trusted: boolean }): boolean {
  if (!opts.enabled || opts.kind !== 'send') return false
  return !opts.recipient || !opts.trusted
}

export function requiresPaymentAuth(opts: { enabled: boolean; thresholdSats: number; satoshis: number }): boolean {
  if (!opts.enabled) return false
  if (!Number.isFinite(opts.satoshis)) return true
  return opts.satoshis >= opts.thresholdSats
}

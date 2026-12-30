/**
 * Keeps secrets off shared surfaces (see ios/SecureSurfaceModule.swift and
 * android/.../SecureSurfaceModule.kt).
 *
 * Every function is a safe no-op returning false in a build made before this
 * native module was added: call sites keep a JS fallback (utils/secureClipboard).
 */
import { requireOptionalNativeModule } from 'expo'

interface SecureSurfaceNative {
  addListener?(event: 'onScreenshot', fn: () => void): { remove(): void }
  pickFeedbackImage?(): Promise<string | null>
  copyFeedbackImage?(jpeg: string): Promise<boolean>
  setSecureWindow(enabled: boolean): Promise<void>
  setRecentsHidden(hidden: boolean): Promise<void>
  setSensitiveString(text: string, expireSeconds: number): Promise<boolean>
}

let cached: SecureSurfaceNative | null | undefined
function native(): SecureSurfaceNative | null {
  if (cached === undefined) {
    try {
      cached = requireOptionalNativeModule<SecureSurfaceNative>('SecureSurface')
    } catch {
      cached = null
    }
  }
  return cached
}

export function isSecureSurfaceAvailable(): boolean {
  return native() != null
}

/** Android: FLAG_SECURE on the activity (no screenshots, recording or Recents preview). iOS: no-op. */
export async function setSecureWindow(enabled: boolean): Promise<boolean> {
  const mod = native()
  if (!mod) return false
  try {
    await mod.setSecureWindow(enabled)
    return true
  } catch {
    return false
  }
}

/** Android 13+: blank Recents thumbnail without blocking screenshots. Elsewhere: no-op. */
export async function setRecentsHidden(hidden: boolean): Promise<boolean> {
  const mod = native()
  if (!mod) return false
  try {
    await mod.setRecentsHidden(hidden)
    return true
  } catch {
    return false
  }
}

/**
 * Copy text marked sensitive. iOS: local-only (no Universal Clipboard) and
 * expiring. Android: hidden from the clipboard preview and cleared after
 * expireSeconds if still ours. Resolves false if the native module is missing.
 */
export async function setSensitiveString(text: string, expireSeconds: number): Promise<boolean> {
  const mod = native()
  if (!mod) return false
  try {
    return (await mod.setSensitiveString(text, expireSeconds)) !== false
  } catch {
    return false
  }
}

/** Event only. No screenshot pixels or photo library access. */
export function listenForScreenshot(fn: () => void) {
  const sub = native()?.addListener?.('onScreenshot', fn)
  return () => sub?.remove()
}

/** Only show the opt-in on builds with both halves of the native handoff. */
export function canPickFeedbackImage() {
  const mod = native()
  return !!(mod?.pickFeedbackImage && mod.copyFeedbackImage)
}

export async function pickFeedbackImage() {
  return native()?.pickFeedbackImage?.() ?? null
}

export async function copyFeedbackImage(jpeg: string) {
  return native()?.copyFeedbackImage?.(jpeg) ?? false
}

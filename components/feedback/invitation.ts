import AsyncStorage from '@react-native-async-storage/async-storage'
import { Platform } from 'react-native'
import { useSyncExternalStore } from 'react'
import { createInvitation } from './feedback'

export const invitation = createInvitation(AsyncStorage)
export const canDetect = Platform.OS === 'ios' || (Platform.OS === 'android' && Number(Platform.Version) >= 34)
const preference = 'feedback.screenshots.v1'
let enabled: boolean | null = null
const listeners = new Set<() => void>()
function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
function update(value: boolean) {
  enabled = value
  listeners.forEach(fn => fn())
}
export function useScreenshots() {
  return useSyncExternalStore(subscribe, () => enabled)
}
export async function loadScreenshots() {
  if (!canDetect || enabled !== null) return
  try {
    const value = await AsyncStorage.getItem(preference)
    if (enabled === null) update(value !== 'off')
  } catch {
    update(false)
  }
}
export function setScreenshots(value: boolean) {
  update(value)
  void AsyncStorage.setItem(preference, value ? 'on' : 'off').catch(() => update(false))
}

let show: (() => void) | undefined
export function openFeedback() {
  show?.()
}
export function registerFeedback(handler: () => void) {
  show = handler
  return () => {
    if (show === handler) show = undefined
  }
}

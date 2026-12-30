import { Linking } from 'react-native'
import { showToast } from '@bsv/expo-wallet-toolbox/ui/components/ui/Toast'

// The GitHub app or browser handles sign-in. Opening the repo cannot confirm a star.
export async function openStarPage(failureMessage: string) {
  try {
    await Linking.openURL('https://github.com/vincemedia/yours-wallet-expo')
  } catch {
    showToast(failureMessage, { type: 'error' })
  }
}

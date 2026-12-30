# What we checked in Preview 8

[Download the signed Android preview](android.md) or [review the previous compatibility checks](preview-7-verification.md). Use Demo or a disposable Testnet wallet. Setup defaults to Mainnet.

## Setup and upgrades

On an Android API 36 emulator, Preview 7 showed “Yours Wallet” a second time below the logo. After installing the signed Preview 8 APK over Preview 7, **Set up wallet** showed one Yours logo, the network choice, and the Create and Restore buttons. The upgrade started with Demo and did not exercise a funded wallet or an existing recovery phrase.

On a fresh iOS 26.5 simulator, the same screen showed one logo. The [setup check](../e2e/maestro/yours-demo.yaml) looks below the logo because iOS also exposes the application's name to accessibility tools.

## Recovery and Community

On Android and iOS, the release builds used for UI testing opened the mobile recovery input and returned to setup. We created disposable Testnet wallets, left the recovery words concealed and reopened the wallets. The [navigation check](../e2e/maestro/yours-community-settings.yaml) starts on Collection with an unlocked test wallet.

- In **Community**, switch between direct messages and threads, open New chat and the workspace creation screen, then visit People and Requests.
- In **Settings → Backup and recovery**, open Check your backup and History and wallet files. Check that the wallet removal action stays outside the backup screen.
- In **Settings → Wallet preferences**, open Advanced wallet settings. Check that recovery actions have their own screen and that Back returns to Requests.

TypeScript passed. Jest passed 2,498 tests and skipped two. ESLint still reports pre-existing hook errors in recovery and messaging screens. The Android package passed signature, alignment and checksum checks. Its signing certificate matches Preview 7.

## Limits

No funds moved, recovery words were not entered, and no messages were sent to other people. Funded restoration, message delivery between devices, physical-device biometrics and the startup-failure recovery path still need verification. This preview has no independent security audit or physical iOS release.

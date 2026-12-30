# What we checked in Preview 7

Use Demo or a disposable Testnet wallet. Setup defaults to Mainnet. This preview has no independent security audit.

[Android build](https://github.com/vincemedia/yours-wallet-expo/releases/tag/v1.8.1-preview.7) · [Companion extension](https://github.com/vincemedia/yours-wallet-browser-extension/releases/tag/v5.1.1-ux.2) · [Recovery guide](yours-wallet.md#extension-compatibility)

## Reproduce the checks

1. Use a fresh Android emulator or iOS simulator. Open Demo, navigate Collection, Community, Cash and Decks, switch appearance, and exit to setup.
2. Select Testnet. In a separate temporary Chrome profile, create an unfunded Testnet extension wallet. Import it on both mobile platforms using **Import from Yours extension**. Compare all three public addresses before continuing. Never record recovery words in a screenshot, shared log or test fixture.
3. On both devices, check the Testnet badge and Collection. Open People and Requests in Community, then Saved requests in Cash. Return to Community. Visit Device security and the backup checkup without changing the authentication policy.
4. Install an update without clearing the app. Check the same deck, network, Cash and Receive. On Android increase the system font scale and scroll to the final payment method.
5. For source checks run `npx tsc --noEmit` and `npx jest --maxWorkers=2`. For Chrome, follow the [extension checks](https://github.com/vincemedia/yours-wallet-browser-extension/blob/ux-refresh/docs/ux-refresh.md).

## Results and limits

- Android API 36 emulator and iPhone 17 Pro simulator on iOS 26.5 passed the navigation and address comparison checks. Both reopened the restored wallet after updating. Cash and Receive were also inspected at 1.65× Android font scale. One emulator cold launch reported 1,319 ms via Android Activity Manager. This says little about physical-device performance.
- TypeScript passed. Jest ran 2,497 passing tests and skipped two. Synthetic transaction tests cover a supported deposit, mismatched ownership, a spent output and an output worth more than a single satoshi. The Chromium suite used synthetic holdings and cancelled the reviewed payment before signing. No live transfer, gift or broadcast was tested.
- The APK passed signature and SHA-256 verification. Check the [installation guide](android.md) before updating. There is no physical iOS release in this preview.
- The native cryptography dependency is now 1.1.12. We have not determined whether older builds exercised the [affected code](https://github.com/margelo/react-native-quick-crypto/security/advisories/GHSA-wrf3-fwx3-8jrv). The production dependency scan still reports seven high and seven moderate findings across Expo, routing, SVG parsing, internationalization and transitive dependencies. These counts include tooling. Runtime reachability and compatible upgrades need review.
- Before production, test funded restoration with historical change and private storage, transfers, gifts, sign-in permissions, backup recovery, physical biometrics and fallback authentication. Complete VoiceOver and TalkBack coverage, large-library profiling, sustained 3D rendering and battery tests.

## Trust assumptions and manual review

The wallet controls spending locally. Installed application code and code served by a connected site can use granted permissions. Restrict grouped permissions to sites you trust and revoke unused access. A lookup discloses public identifiers to providers. A provider can link queries, omit or delay results, and provide stale information. A balance lookup alone gives it no right to spend.

Recovery checks the selected network and deposit key before accepting a supported output into the local wallet. This is the same output in both wallets. Spending it in one affects the other. The index is for discovery. Verification relies on WhatsOnChain for transaction data and unspent status, and on the wallet SDK for acceptance. Keep the original export and records until all holdings have been accounted for.

Treat a submitted payment as pending. For a zero-confirmation decision require at least `SEEN_ON_NETWORK` with no known competing transaction. This threshold cannot guarantee settlement and excludes miner collusion.

The BSV review was manual. The automated guardrail checker was unavailable. Review covered the changed identity, network, output, fee and authorization checks. The release does not add a contract, payment channel, operator escrow or direct broadcast service. Funded settlement, failure recovery and end-to-end migration remain unverified.

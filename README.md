<div align="center">

<img src="showcase/public/brand/icon-192.png" width="72" height="72" alt="">

# Yours Wallet

**Send and receive Bitcoin SV, browse your collectibles and keep separate wallets in one app.**

[Download the Android APK](https://github.com/vincemedia/yours-wallet-expo/releases/download/v1.8.1-preview.8/yours-wallet-1.8.1-preview.8.apk) · [Watch the launch trailer](video/yours-wallet.mp4) · [Build for Android or iOS](#build-from-source)

<a href="video/yours-wallet.mp4"><img src="docs/images/yours-wallet-preview.gif" width="100%" alt="Watch the Yours Wallet trailer. Follow a demo payment between two decks, flip through an album and unwrap a gift."></a>

[Download MP4 · 30 MiB](https://github.com/vincemedia/yours-wallet-expo/releases/download/v1.8.1-preview.4/yours-wallet-launch.mp4) · [English captions](video/yours-wallet.en.srt) · [Follow along in the demo](docs/launch-trailer.md)

**Try the demo without a recovery phrase or funds.** The sample wallet resets when you leave.

</div>

> [!WARNING]
> **Use Demo or a disposable testnet wallet.** Mainnet is the default when you leave Demo. Switch to Testnet before setup. Keep funded recovery phrases and real funds out of this preview. Previews 7 and 8 use `react-native-quick-crypto` 1.1.12. Older previews used a version covered by a [key handling advisory](https://github.com/margelo/react-native-quick-crypto/security/advisories/GHSA-wrf3-fwx3-8jrv). Exposure in those builds remains undetermined.

## Get the app

- **Android** · [Install the signed preview](#install-on-android) on a phone or [build a development version](#build-for-android).
- **iOS** · [Build for the iOS Simulator](#build-for-ios) on a Mac. For an iPhone, follow the [device signing steps](docs/development.md#run-on-an-iphone).
- **Already installed?** [Set up a mainnet wallet](#start-on-mainnet), [get test coins](#practice-on-testnet) or [check Yours extension compatibility](docs/yours-wallet.md#extension-compatibility).

## Explore the wallet

A fresh install opens **DEMO · Sample funds** with Pixel Foxes and Counterfeit Rares. In **Collection**, tap the album cover to flip through your cards, or open one of the three sealed packs. In **Cash**, try sending BSV or requesting a payment, then check the activity list to see what changed.

| Browse your album | Choose a deck | Find a collector |
| --- | --- | --- |
| [![Flexfolio album with three unopened packs](docs/images/collection.png)](docs/images/collection.png) | [![Open 3D deck box and wallet selector](docs/images/decks.png)](docs/images/decks.png) | [![Collectors with matching cards and Message buttons](docs/images/people.png)](docs/images/people.png) |

A **deck** is a wallet profile with its own balance, collection and activity. Tap the deck name in the bottom bar. Drag the box to turn it or tap to open it. Tap another deck to preview its collection. Choose the green **Switch** button to make that deck active.

Missing a card? Browse a set in **Catalog** and add the card to **Wants**. In the demo, **Community → People** shows who has a match. Tap **Message** to ask about a swap. You can also [send a gift, set a price alert or request a payment in chat](docs/yours-wallet.md#explore-the-demo).

**Set up wallet** clears sample activity and opens setup. Once you have a wallet, **Settings → Try demo** opens a fresh sample session. Choose **Back to wallet** to discard sample activity and return to your wallet.

See [how the mobile app and browser extension work together](docs/product-family-ui.md) for shared controls and platform differences.

## Install on Android

[Yours Wallet 1.8.1 · Android preview 8](https://github.com/vincemedia/yours-wallet-expo/releases/download/v1.8.1-preview.8/yours-wallet-1.8.1-preview.8.apk) · 168 MiB · Android 7.0+ · 64-bit ARM or x86

Already using Yours Preview? Choose **Update** to keep your wallet data. In Decks, tap a row to preview it and choose **Switch** to activate it.

1. On your phone, open the download link above and save the APK. You can [verify its checksum](docs/android.md#verify-the-download-from-a-computer) against the [release notes](https://github.com/vincemedia/yours-wallet-expo/releases/tag/v1.8.1-preview.8).
2. Open the APK from **Downloads**. If prompted, temporarily allow the browser or file manager to install unknown apps. Tap **Install** or **Update**.
3. Open **Yours Preview** and turn off the temporary installation permission. [View the full sideloading guide](docs/android.md) for device-specific steps.

Updating keeps your saved network. If installation fails, [check the signing and device requirements](docs/android.md#updating-or-troubleshooting) before removing anything. Uninstalling erases local wallet data.

## What can I do with my own wallet?

Preview 8 brings group chats, searchable threads and workspaces into Community. Open **Settings → Backup and recovery** to check your backup or manage wallet files. See [what was verified and what remains open](docs/preview-8-verification.md).

| Feature | With your wallet | In the demo |
| --- | --- | --- |
| Cash | Send BSV, save requests, annotate receipts and track monthly spending. | Try payments with sample balances. |
| Decks | Customize a deck, lock it or include its balance in your portfolio. | Switch between sample collections and open gifts. |
| Collection | Pin sets, share selected artwork or wrap an identity transfer as a gift. | Open a sample pack and send a card between decks. |
| Catalog | Search 1Sat listings and sales, check missing editions and set in-app price alerts. | Try minting, offers, swaps and price alerts. |
| Connections | Open **Settings → Browser** to visit dApps and sign in. | Find collectors and negotiate trades in chat. |

### Start on mainnet

> [!WARNING]
> **Mainnet uses real BSV.** The [small mainnet transfer check](docs/prototype-parity.md#mainnet-payment-check) used development builds. Recovery of a funded wallet still needs testing. Follow the [testnet instructions](#practice-on-testnet) to practice safely.

1. Choose **Set up wallet**. Leave **Mainnet** selected and tap **Create a wallet**. Name your deck and follow the backup prompts. Keep your phrase offline and preserve your [wallet history backups](docs/yours-wallet.md#decks-privacy-and-backups).
2. **Receive BSV.** Check the **MAINNET** badge and deck name. Open **Cash → Receive → To a BSV address → Copy** and share the address with the sender. For a PeerPay sender, choose **Share remote link** instead. Start small and check **Cash** for the receipt.
3. **Send BSV.** Open **Cash → Send**. Check the recipient, amount and fee before confirming. Open **All activity** to see the receipt. If submission is uncertain, check the transaction before trying again.

**Restoring from the Yours extension?** Choose **Restore a wallet → Import from Yours extension** for a phrase or Yours JSON backup. Check the addresses on the original network. If you already used mobile recovery, choose **Collection → Find extension collectibles** without deleting your deck. Supported one-sat image deposits can be verified individually after an extension import. Other extension assets remain view only. [How recovery and collectible discovery work](docs/yours-wallet.md#extension-compatibility).

**Using more than one phrase?** On the latest source build, choose **Settings → Create independent wallet** for a fresh phrase or **Import independent wallet** to bring one over. Each phrase needs its own backup. All wallets on this installation share the device unlock. [How decks and backups work](docs/yours-wallet.md#decks-privacy-and-backups).

### Practice on testnet

1. Choose **Set up wallet → Testnet** and create a separate practice wallet. For an existing deck, [switch networks in Settings](docs/yours-wallet.md#switch-networks).
2. Check for **TESTNET**. Open **Cash → Receive → To a BSV address → Copy**.
3. Open the [BSV Blockchain faucet](https://bsvblockchain.com/faucet), choose **Testnet** and select **Paste a 1address**. Paste only the receiving address, claim test coins and return to **Cash**. Test coins have no monetary value. If the faucet fails, another BSV testnet wallet can send practice coins to the same testnet address. Never switch to Mainnet to complete a faucet claim.

## Build from source

Yours uses native wallet modules, so you need an [Expo development build](https://docs.expo.dev/guides/local-app-development/). Expo Go cannot run the app. You can try the demo on an emulator or simulator without API keys or a developer account.

### Set up the project

Use Git, Node.js 22.23.4 and npm 10. Run the following once, then choose a platform below.

```sh
git clone https://github.com/vincemedia/yours-wallet-expo.git
cd yours-wallet-expo
npm ci
```

Keep npm install scripts enabled so the [dependency patches](patches/) apply. Run the remaining commands from the project root.

### Build for Android

Install JDK 17 and [Android Studio](https://docs.expo.dev/workflow/android-studio-emulator/). In SDK Manager, install Android SDK Platform 36, Build Tools 36.0.0, Platform Tools, NDK 27.1.12297006 and CMake 3.22.1. Set `ANDROID_HOME` to your SDK directory and add its `platform-tools` directory to your `PATH`.

Start an emulator in Device Manager or connect a phone with USB debugging enabled. Check that `adb` lists it, then build and launch the app.

```sh
adb devices
npx expo run:android --device
```

Select your device when prompted. Expo generates the Android project on the first run. To build without a connected device, see [debug APK](docs/development.md#build-for-android) or [standalone APK with signing](docs/development.md#build-the-standalone-android-preview).

### Build for iOS

On macOS, install Xcode 26 or later with an [iOS Simulator runtime](https://docs.expo.dev/workflow/ios-simulator/), CocoaPods, Python 3 and [Rust with rustup](https://rustup.rs/). Open Xcode once to finish setup. The app targets iOS 16.4 or later.

```sh
open -a Simulator
npm run ios-run
```

The first build compiles two Rust frameworks and React Native from source. To choose a simulator or [a physical iPhone](docs/development.md#run-on-an-iphone), run `npm run ios-run -- --device`. For Xcode, follow the [workspace setup](docs/development.md#build-for-ios).

### Confirm the build

On a fresh install, look for **DEMO · Sample funds** and three sealed packs. **Set up wallet** should show **Mainnet** selected. Choose **Testnet** before creating a practice wallet.

On subsequent launches, run `npm start` and press `a` for Android or `i` for iOS. Rebuild after changing native dependencies.

Run the type check and automated tests in a second terminal.

```sh
npx tsc --noEmit
npm test -- --watchman=false --ci --maxWorkers=4
```

## More resources

[Wallet guide](docs/yours-wallet.md) · [Build troubleshooting](docs/development.md#troubleshooting) · [Simulator checks and known limits](docs/prototype-parity.md#verification) · [Project structure](docs/development.md#find-your-way-around-the-code)

[License](LICENSE) · [Notice](NOTICE) · [Patent terms](PATENTS) · [Outfit font license](assets/yours/OFL.txt)

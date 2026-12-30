# Develop Yours Wallet

Start with the [local build instructions](../README.md#build-from-source) for the clone, toolchain and first launch. The commands below assume you have run `npm ci` in the project root. Local builds use the Expo development client and need no EAS project.

## Build for Android

Run `npx expo run:android --device` and select a running emulator or authorized phone. Expo generates the ignored `android` directory on first build. The development app and the downloaded **Yours Preview** have separate Android package IDs and separate storage.

To compile a debug APK without a connected device, run the following in a POSIX shell. Skip the first line if the Android project is already generated.

```sh
npx expo prebuild --platform android --no-install
(cd android && ./gradlew :app:assembleDebug)
```

The development APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. Use `adb install -r android/app/build/outputs/apk/debug/app-debug.apk` on your development device and run `npm run android` to connect to Metro. On Windows, run `gradlew.bat :app:assembleDebug` from the generated Android directory.

## Build for iOS

Use `npm run ios-run` for the default simulator or `npm run ios-run -- --device` to choose another destination. The Xcode project is tracked in Git. Keep it when rebuilding dependencies so the widget, entitlements and Podfile settings stay intact.

The npm command runs [the iOS preparation script](../scripts/prepare-ios.sh) before Expo. It builds missing SecpNative and EngineNative XCFrameworks for the device and simulator, syncs their Swift bindings and applies the same ExpoModulesJSI compatibility changes as the simulator tests. The Rust build scripts use rustup to install the iOS targets. The first run downloads toolchains and compiles native code. Later runs reuse the frameworks.

The development client needs React Native built from source. The npm command sets `RCT_USE_PREBUILT_RNCORE=0`. To prepare the workspace for Xcode manually or refresh CocoaPods after a dependency change, run these steps from the project root.

```sh
npm run preios-run
(cd ios && RCT_USE_PREBUILT_RNCORE=0 pod install)
open ios/YoursWallet.xcworkspace
```

CocoaPods may update `ios/Podfile.lock` and the Xcode project when switching from prebuilt React Native to a source build. Review those local changes before committing.

Select the **YoursWallet** scheme and an iOS Simulator. Run `npm start` in another terminal if you launch from Xcode. Use local signing for simulator builds that access the keychain.

### Run on an iPhone

1. Open the workspace as described above. In Xcode, add your Apple account and choose your team under **Signing & Capabilities** for both **YoursWallet** and **YoursWalletWidget**.
2. Check that the team can provision the app, widget, shared App Group and NFC reader entitlement. If you use your own identifiers, also update the App Group in the app configuration, entitlements, [widget](../ios/YoursWalletWidget/YoursWalletWidget.swift) and [native bridge](../modules/widget-bridge/ios/WidgetBridgeModule.swift).
3. [Pair the iPhone with Xcode](https://developer.apple.com/documentation/xcode/running-your-app-in-simulator-or-on-a-device), enable Developer Mode if prompted, then run `npm run ios-run -- --device` and select the phone. Keep Metro reachable from the device.

A simulator build cannot be installed on an iPhone. For TestFlight or ad hoc distribution, configure release signing for both targets and follow [Apple’s archive and distribution guide](https://developer.apple.com/documentation/xcode/distributing-your-app-for-beta-testing-and-releases).

## Choose a network

Fresh profiles default to **mainnet**. Choose **Testnet** after exiting the demo for a practice wallet. To start a new wallet on testnet by default, run `EXPO_PUBLIC_DEFAULT_CHAIN=test npm start` in a POSIX shell. Saved profiles keep their selected networks. Check the badge before use. The E2E harness blocks mainnet.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| The APK link returns 404 | Open the [release list](https://github.com/vincemedia/yours-wallet-expo/releases) and check the version against the [Android guide](android.md). |
| Android reports a missing SDK or device | Check `java -version` for JDK 17, `ANDROID_HOME` for the SDK path and `adb devices` for a device listed as `device`. Accept the USB debugging prompt on the phone. |
| Xcode cannot find a native framework | Check `xcodebuild -version`, `rustup show` and `pod --version`. Run the [manual workspace steps](#build-for-ios) after fixing any missing tools. |
| The linker reports missing React Native inspector or packager symbols | Reinstall pods with `RCT_USE_PREBUILT_RNCORE=0` as shown above, then rerun `npm run ios-run`. |
| The iOS development client closes on Decks with “The app context has been lost” | Quit the app, keep its existing Metro server running and launch Yours Wallet normally from the simulator home screen. During QA this recovered the deck view after a development URL launch. Avoid clearing the app or simulator, which can destroy wallet data. The underlying Expo crash remains open. |
| The client opens but cannot load JavaScript | Run `npm start -- --clear` from this checkout. Connect the development app to that Metro server. For a USB-connected Android device on the default port, try `adb reverse tcp:8081 tcp:8081`. |
| A native module is missing after an update | Run `npm ci` with install scripts enabled, then repeat the platform build. A Metro restart only reloads JavaScript. |

## Build the standalone Android preview

For the ready-made build, [download the signed APK](android.md). To package your own copy, complete the [Android toolchain setup](../README.md#build-for-android) first. Run the following in a POSIX shell at the root of a fresh checkout to avoid carrying over changes from local test builds.

```sh
(
  set -e
  unset EXPO_PUBLIC_E2E
  export EXPO_NO_DOTENV=1
  npx expo prebuild --platform android --no-install
  cd android
  ./gradlew :app:clean
  EXPO_PUBLIC_DEFAULT_CHAIN=main NODE_ENV=production \
    ./gradlew --init-script ../scripts/android-preview.gradle :app:assembleRelease \
    -PreactNativeArchitectures=arm64-v8a,x86_64
)
```

The clean step clears cached Android resources, including old demo artwork. The [preview script](../scripts/android-preview.gradle) uses the package `com.vincemedia.yourswallet.preview`. The output is unsigned. To install it, use an existing Android signing keystore outside the repository. Set `KEYSTORE` to its absolute path. If you need a new key, follow the [Android signing guide](https://developer.android.com/studio/publish/app-signing#generate-key).

```sh
tools="$ANDROID_HOME/build-tools/36.0.0"
out="android/app/build/outputs/apk/release"
"$tools/zipalign" -P 16 -f 4 "$out/app-release-unsigned.apk" "$out/aligned.apk"
"$tools/apksigner" sign --ks "$KEYSTORE" --out "$out/yours-preview.apk" "$out/aligned.apk"
"$tools/apksigner" verify --verbose --print-certs "$out/yours-preview.apk"
```

Enter passwords at the signing prompt. [Android’s signing tool](https://developer.android.com/tools/apksigner) checks the final APK. Install your copy on a separate test device with `adb install "$out/yours-preview.apk"`. It runs without Metro. Your own key cannot update the published APK. Future updates require the same signer and a nondecreasing version code. Increment the version code and preview suffix for a new distribution.

## Find your way around the code

| Task | Start here |
| --- | --- |
| Change first launch, demo exit or network selection | [Home and setup](../app/index.tsx) |
| Follow a sample action or live wallet read | [Demo state](../components/yours/demo.ts) and [wallet data](../components/yours/Wallet.tsx) |
| Edit tabs, the album or the 3D deck box | [Shell](../components/yours/Shell.tsx), [Album](../components/yours/Album.tsx) and [DeckBox](../components/yours/DeckBox.tsx) |
| Inspect create and restore flows | [Mnemonic setup](../app/auth/mnemonic.tsx), [independent wallets](../app/auth/independent.tsx) and [extension import](../app/auth/yours.tsx) |
| Trace the embedded browser | [Browser](../app/browser.tsx) |
| Check behavior on devices | [Tested flows](prototype-parity.md#verification) and [network selection](../e2e/maestro/yours-network.yaml) |

## App identity

The Expo slug and npm package name are `yours-wallet`. The iOS bundle ID and Android package are `com.vincemedia.yourswallet`. The iOS widget uses the app group `group.com.vincemedia.yourswallet`. The checked-in Xcode project uses the target name `YoursWallet`.

Widget links use `yours-wallet://quick/` and workspace invitations use `yours-wallet://join`. The existing browser and wallet schemes remain registered for compatibility with pairing and invite links. Feedback opens a GitHub issue draft. Review the text and any screenshots before posting. Keep recovery words, private keys, payment details and personal information out of public issues.

Before releasing through EAS, link a new EAS project, configure signing for the app and widget, and review the inherited assets, service endpoints and environment variables. The source project's EAS project, Apple team, App Store submission settings and public WhatsOnChain keys have been removed from the active configuration.

## Source and credits

The public release starts from a snapshot of Yours Wallet. The Expo app builds on the [upstream mobile wallet at 53f847e](https://github.com/vincemedia/bsv-browser/commit/53f847e4db31ce2aac883aac07db4a2d3a2c00ea). Changes include the native collection interface, independent wallets, a disposable demo and the Android preview build.

The original [license](../LICENSE), [notice](../NOTICE) and [patent terms](../PATENTS) are preserved. [Outfit](../assets/yours/OFL.txt) is the display font. The sample catalog contains Pixel Foxes and Counterfeit Rares. The software license does not grant additional rights in the collectible artwork or brand marks.

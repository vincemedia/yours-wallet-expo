# Install the Android preview

[Download Yours Wallet 1.8.1 preview 7](https://github.com/vincemedia/yours-wallet-expo/releases/download/v1.8.1-preview.7/yours-wallet-1.8.1-preview.7.apk) · [Release notes and checksum](https://github.com/vincemedia/yours-wallet-expo/releases/tag/v1.8.1-preview.7)

This is a signed, standalone APK for Android 7.0 or later on 64-bit ARM and x86 devices (arm64-v8a and x86_64). Fresh installs open in **Demo**. Choose **Set up wallet** to leave the demo. New wallets default to **Mainnet**, where payments use real BSV. Read the [mainnet guide](../README.md#start-on-mainnet) before receiving funds. To practice, select **Testnet** during setup and [get test coins](../README.md#practice-on-testnet).

> [!WARNING]
> **Use Demo or a disposable testnet wallet.** Mainnet is the default when you leave Demo. Switch to Testnet before setup. Keep funded recovery phrases and real funds out of this preview. Preview 7 upgrades `react-native-quick-crypto` to 1.1.12. Earlier builds used a version covered by a [key handling advisory](https://github.com/margelo/react-native-quick-crypto/security/advisories/GHSA-wrf3-fwx3-8jrv). Exposure in those builds remains undetermined.

## Install from your phone

1. Tap the download link above. If you opened the release notes instead, expand **Assets** and choose the file ending in `.apk`.
2. Open **Downloads** and tap `yours-wallet-1.8.1-preview.7.apk`.
3. On Android 8 or later, if Android asks for permission, open **Settings** from that prompt. Enable **Allow from this source** only for the browser or file manager that opened the APK. Go back and tap **Install**. Leave Play Protect enabled. Stop if your device blocks installation or reports a harmful file.
4. On a fresh install, open **Yours Preview**. Look for **DEMO · Sample funds** and three sealed packs. [Explore the wallet](../README.md#explore-the-wallet) to try it without importing a wallet.
5. Turn that permission off again under **Settings → Apps → Special app access → Install unknown apps**. Choose the app you used to open the APK. Labels vary by phone. [Google’s guide to installing apps](https://support.google.com/pixelphone/answer/7391672) covers the Pixel settings.

The preview uses its own Android package, `com.vincemedia.yourswallet.preview`. It can coexist with the development app. Neither Expo Go nor a connection to a development computer is required.

On Android 7 the setting is under **Security → Unknown sources** and applies to all installers. Switch it off immediately after installation.

## Verify the download from a computer

Compare the SHA-256 digest with the one in the release notes. The checksum file is a separate release asset. From the directory containing both downloaded files, run the command for your system.

| System | Command |
| --- | --- |
| macOS | `shasum -a 256 -c yours-wallet-1.8.1-preview.7.apk.sha256` |
| Linux | `sha256sum -c yours-wallet-1.8.1-preview.7.apk.sha256` |
| Windows PowerShell | `Get-FileHash .\\yours-wallet-1.8.1-preview.7.apk -Algorithm SHA256` |

If you already use Android platform tools, you can install the verified APK with `adb install -r yours-wallet-1.8.1-preview.7.apk`. Choose a device with `adb -s DEVICE_ID install -r yours-wallet-1.8.1-preview.7.apk` if several are connected.

## Updating or troubleshooting

Install preview 7 over an earlier signed Yours Preview and choose **Update**. The app keeps the network saved for each profile. An existing testnet wallet will still show **TESTNET**. Use [BSV network in Settings](yours-wallet.md#switch-networks) to change it.

- **App not installed** can indicate an unsupported CPU, a managed-device restriction or an existing installation signed by a different key. Check these before retrying. Do not uninstall a wallet to fix an update error. Uninstalling removes local data.
- **Missing balances after restore** may reflect a different network or legacy address. Review [which keys and addresses are supported](yours-wallet.md#extension-compatibility) before using any recovery material.
- **Building from source** uses a separate signing step. See [the development guide](development.md#build-the-standalone-android-preview).

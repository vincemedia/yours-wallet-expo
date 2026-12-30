# Yours Wallet on Expo

The first launch opens a sample wallet. **Mainnet** is the default when you leave the demo and set up a new wallet. Mainnet payments use real BSV. A [small mainnet transfer](prototype-parity.md#mainnet-payment-check) was tested on the development builds. Recovery with funded wallets and physical-device security still need testing. Keep your original wallet and backups. Use a disposable testnet wallet for this preview.

This guide follows the current source. Preview 7 still uses the earlier Settings and Community menus. Use the [prototype checklist](prototype-parity.md) to find a screen or check which actions use sample data.

> [!WARNING]
> **Use Demo or a disposable testnet wallet.** Mainnet is the default when you leave Demo. Switch to Testnet before setup. Keep funded recovery phrases and real funds out of this preview. Preview 7 upgrades `react-native-quick-crypto` to 1.1.12. Earlier builds used a version covered by a [key handling advisory](https://github.com/margelo/react-native-quick-crypto/security/advisories/GHSA-wrf3-fwx3-8jrv). Exposure in those builds remains undetermined.

## Try it

1. On a fresh install, open Collection in the labelled demo. Open a pack, search for Vapor Pepe, turn a deck box, or view Trading from the deck tab.
2. Choose **Set up wallet** to leave the demo. Choose **Try the demo** for a fresh sample wallet. Sample holdings, folders, orders, handles and activity live in memory only.
3. Choose **Create a wallet** for a new phrase. Under **Restore a wallet**, choose mobile recovery, a Yours extension backup, printed mobile shares or desktop copy. An existing installation opens the stored wallet. **Settings → Try demo** starts an isolated sample session. Exiting returns to the real wallet.
4. Open **Cash** for balance, recent activity and send or receive. Check the network badge. The USD quote comes from the [WhatsOnChain BSV exchange rate](https://docs.whatsonchain.com/blockchain-data/exchange-rate). Testnet coins have no cash value.
5. For dApps and sign-ins, open **Settings → Browser**. Use the wallet icon to return.

## Switch networks

On first setup, choose **Mainnet** or **Testnet** above **Create a wallet**. The same choice applies to the restore options. For mainnet, follow the [first payment walkthrough](../README.md#start-on-mainnet).

For an existing wallet, activate the deck you want to change. Open **Settings → Wallet preferences**. Under **Advanced**, open **BSV network** and choose the network you want. Wait for the wallet to reopen and check the badge above **Cash**. Changing networks shows that network’s balances and activity for the active profile. It does not convert or move coins. Switch back to see the previous balance.

### Get practice coins

1. Use a separate practice wallet. Check that the top of **Cash** says **TESTNET**.
2. Select **Receive → To a BSV address → Copy**.
3. Open the [BSV Blockchain faucet](https://bsvblockchain.com/faucet). Select **Testnet** and **Paste a 1address**. Paste only the receiving address and complete the claim. Never enter a recovery phrase on the faucet.
4. Return to **Cash** and check for the incoming payment. If it does not appear, verify the selected deck and network on both sides. Testnet coins have no cash value.

## Send and receive

Open **Cash** and verify the deck and network. A small mainnet balance can be worth less than a cent. The satoshi count is the exact unit to check.

- **Receive by identity.** Select **Receive → Share remote link**. Share the link or let another PeerPay wallet scan it. The link includes the delivery host. **Copy** copies just the public identity key. Confirm the network with the sender.
- **Receive by address.** Select **Receive → To a BSV address**. Enter an optional amount before choosing the method to include it in the QR code. Copy gives the address alone. Keep the app open while it checks for the payment.
- **Send.** Select a visible wallet on the same network or enter the intended recipient. On **Review**, tap the shortened identity key in **To** to see and select the full key. Check the recipient, amount and estimated network fee before sending. Send Max fills in the estimated amount after fees. A compatible identity payment and a conventional address payment use different delivery methods.
- **Check a payment.** Open **All activity** and tap the record for its transaction ID. An outgoing balance change includes the fee. When the transaction and its wallet inputs can be reconciled, the receipt breaks down the sent amount and fee. **Awaiting confirmation** means the wallet has recorded the transaction and still lacks a confirmation proof.
- **Uncertain result.** Check both wallets and the transaction ID before retrying. Avoid sending twice. A failed refresh can leave the last known balance on screen with its timestamp.
- **Export.** Load the full activity list, choose any filters and share CSV text. Export is unavailable with hidden balances or incomplete history. The CSV can include sensitive payment information.

## Explore the demo

- **Send a gift.** Tap the album cover and choose a card. Select **Send → Wrap as a gift**, type part of a name and choose Trading. Review the destination, watch the seal close and confirm. Switch to Trading and open Collection to tear the new pack. You can also tap **Open pack**.
- **Find a recipient.** In **Cash → Send**, search by name, handle, paymail or identity key. Your other decks appear first. The review labels an address outside the sample directory. No demo transaction reaches an external wallet.
- **Request sample BSV.** Open **Community → People**, search for Jeynik, tap **Message** and type `/ask 0.01`. Review the request and confirm. A reply arrives after a few seconds. You can withdraw a pending request. If you switch decks, any payment goes to the deck that made the request.
- **Watch a price.** Open **Catalog → Pixel Foxes → Ceiling**, enter 1 BSV and tap **Watch price**. The bell opens a price alert that takes you to the matching listings in **Wants**. Tap **Remove ceiling** to clear it. A match never spends your balance automatically.
- **Read the charts.** Tap the small chart in Cash to expand it, or open a coin, Collection value or a set's Market tab. Drag the marker or step one day at a time with the arrows. The deck total includes visible collectibles and coins.
- **Browse the album.** Drag across the page or use the arrows below it. A short drag returns to the current page. Returning from a card keeps your place.

| Flexfolio wraps the card | Trading gets a sealed pack | The card is revealed |
| --- | --- | --- |
| ![Gift review showing Trading as the recipient](images/wrap.png) | ![Unopened pack with a tear strip in Trading](images/waiting.png) | ![Vapor Pepe revealed in the Trading deck](images/received.png) |

## Decks, privacy and backups

- Open the fifth tab. The current deck is marked **Active**. Tap another deck for a read-only preview, then choose **Switch** to activate it. Drag the box to turn it, tap to open it and pull up a card or tap **View cards**. Expand the box to change its finish.
- **New deck → Shared recovery phrase** uses the first wallet’s phrase. **Create independent wallet** generates a separate phrase on the device and lets you choose its network. **Restore wallet** imports a separate wallet. Each independent wallet needs a separate backup. This installation shares a device unlock boundary and a single encrypted recovery record across wallets. Deleting the entire wallet removes every local phrase.
- Open a profile to load its holdings. Other visible profiles on the same network can show their last collection snapshot until lock. These previews are read-only and can be stale. Switch to the owner before spending or transferring. Folder membership is saved locally by network and identity.
- Open **Settings → Backup and recovery → Back up this wallet** for each independent wallet. Use **Check your backup** to verify saved words. Keep the original paths for an extension import and the deck index for any shared profile. Use **History and wallet files** in the same menu to manage encrypted history and import or export wallet files. Words alone may be insufficient to reconstruct change outputs. Desktop copy supports one mobile recovery phrase. Never paste recovery words into a website, issue or log.

## Extension compatibility

The [Yours extension source](https://github.com/yours-org/yours-wallet/tree/ccdd6f480906c06cfa1481ad3a66f4abc8a5cc9e) defines the default paths. The importer accepts valid English BIP39 phrases and Yours mnemonic JSON with path fields. It previews public addresses on the selected network.

| Key | Path |
| --- | --- |
| Yours identity | `m/0'/236'/0'/0/0` |
| Yours payment | `m/44'/236'/0'/1/0` |
| Yours ordinal | `m/44'/236'/1'/0/0` |
| RelayX ordinal override | `m/44'/236'/0'/2/0` |
| Twetch payment override | `m/0/0` |

#### Find your extension collectibles in preview 5 and newer builds

- **New installation** — Choose the original network, then **Restore a wallet → Import from Yours extension**. Enter the Yours or Panda phrase, paste the JSON or open the backup file. Choose **Check addresses** and compare all three addresses with the extension. Keep **Find extension collectibles** on and choose **Restore wallet**. For a different source, select RelayX, Twetch or Other wallet as appropriate.
- **Already used Recovery phrase or key** — Keep your deck. Open **Collection → Find extension collectibles** or **Settings → Move from extension → Find extension collectibles**. This checks the default Yours extension addresses for those same words. Your mobile signing address, funds and profile stay unchanged. Custom paths require the correct source or original JSON at import.
- **Missing cards** — Check the network and original account. Pull down to refresh Collection. An incomplete result means a service or page could not be checked. Retry when connected. A private or custom extension storage provider may have records the default 1Sat service cannot see.

When enabled, the app signs in to the default 1Sat wallet service with the extension identity and queries the public index for the payment, ordinal and signing addresses plus the first five addresses from each of the two extension deposit schemes. The services can associate those addresses with your requests. Recovery words stay on the device. Stop these checks for the current deck and network under **Settings → Move from extension → Stop syncing collectibles**. The individual address checks on the review screen also send the selected public address to WhatsOnChain and 1Sat.

**Settings → Move from extension → Check extension balances** asks for device authentication, then reads stored BSV, BSV21 base units and up to 20 recent actions from the default 1Sat provider. These balances stay separate from Cash. An unavailable result means the service could not be checked.

**Collection** merges results by outpoint. After importing the original extension identity, open a card and choose **Verify and restore collectible** if offered. Verification shares the transaction ID and script hash with WhatsOnChain. It checks the network, transaction, unspent output and a matching deposit key before adding the output to the local wallet. This step does not send the card or pay a fee. Reopen the card to see available controls.

This works for supported one-sat image inscriptions at the first five keys of each supported deposit scheme. Other scripts, token holdings and cards found through a mobile phrase lookup stay view only. Keep the original wallet available. A scan checks up to 10,000 storage outputs and 20 pages of 100 results per address. The index may lag or omit some scripts, media and inscriptions.

To move ordinary BSV, open the mobile receiving address and use the original extension to send a small payment on the same network. Confirm receipt before moving more. There is no automatic sweep. Leave tokens and ordinals in the original wallet until you have a compatible transfer path. Keep the original export with all derivation paths even after checking the words. Printed mobile shares alone cannot encode custom paths.

The mainnet Catalog reads listings and sales from the [1Sat APIs](https://docs.1satordinals.com/public-apis). Market writes, offers, swaps, mock handles and simulated social activity stay in the demo. Several utility flows still use the inherited native toolbox screens.

## Community with your wallet

- **Messages** opens your encrypted conversations. Tap **New chat** and pick one person for a direct message or several for a group. Use **Threads** to find replies. Open **Workspaces** to start or join a workspace, then select its name to browse channels.
- **People** searches saved contacts and addresses. Choose **All contacts** to manage or transfer your contact list.
- **Requests** shows incoming payment requests and conversation invites. Check the recipient and amount before paying. If the inbox is unreachable, choose **Retry** or use **Receive nearby** with a payer who is with you. QR codes you saved for receiving funds live under **Cash → Saved requests**.

## Personalize a live wallet

See the [Android installation guide](android.md) and [preview verification notes](preview-7-verification.md). Use **Settings → Devices and trust** for pairing and **Settings → Connected apps** for app permissions and spending controls.

### Decks and Cash

- Tap the deck name, then **Customize deck**. Pick a color, pattern and finish. Use an owned card or choose a photo from Files. Pin decks and move them within the pinned or unpinned group.
- **Require device unlock** uses the phone’s authentication screen when opening the profile. It hides cross-deck previews and excludes this deck from combined balances. It is an app screen lock. It does not create another recovery phrase or encrypt each deck separately.
- Turn on **Include in portfolio** in each deck you want to count. **Cash → Portfolio** combines last-seen balances for visible decks on the active network since unlock. Read the timestamps before relying on a total. Use **Watch addresses** for a public address outside the wallet. Checking it discloses the address to WhatsOnChain.
- Pick BSV, sats or a display currency in **Cash → Portfolio**. USD uses WhatsOnChain. Other currencies use [Frankfurter reference rates](https://frankfurter.dev/v1/) against USD. Balance history estimates daily closing balances by working back through recorded activity. Load all history when prompted. Unconfirmed activity can already be reflected in the spendable balance.
- Save an address or amount from **Receive** and reopen the QR under **Cash → Saved requests**. Check activity separately for payment. Add notes and categories to transaction details. They are included when sharing a CSV. Notes, saved requests, Wants, appearance and opened-pack state are device preferences. Keep secrets out of these fields.

### Collecting and gifts

- Open a card to favorite it, pin its set or change an album cover. **Collection → My collection** shows repeated edition numbers and lets you select up to nine cards. Check the image sheet before sharing. Enable App Lock and set a device passcode for the authenticated handoff view.
- For compatible inscriptions, use **Preview** to play embedded audio or video with the system web media player. Codec support varies by device. OBJ and uncompressed binary glTF previews show a rotatable sample of vertices from the first mesh. External resources, textures and animations are excluded. The limit is 4 MB, or 512 KB for OBJ.
- **Send** on a locally held collectible lets you wrap it when sending to a wallet identity. Review the recipient, network and fee. A real transfer spends funds and transfers ownership. The recipient’s Yours app shows a sealed pack after it accepts the delivery and finds the output. Opening it makes no further transaction. Wrapping is visual. Other wallets and the underlying collectible viewer may show the content immediately. The opened state is local and can reset on another installation.
- Open **More** on a local card to hide it. Eligible cards also offer **Burn collectible** here. Burning requires typed confirmation and permanently destroys the collectible.
- All demo gifts come from [Pixel Foxes](../showcase/lib/data/foxes.generated.json) and [Counterfeit Rares](../showcase/lib/data/local-collections.generated.json). Each deck starts with a [repeatable selection](../showcase/lib/data/parcels.ts). Demo packs use sample inventory and convey no ownership. The Pixel Foxes demo generates additional cards from the bundled artwork and trait frequencies.


### Catalog and alerts

Search sends terms to GorillaPool. Mainnet listings and sales are read-only. Media filters operate on the current page. Open a listing to see the collection identifier, available supply and signatures reported by the index. A collection signature does not establish that every item claiming that ID belongs to its creator. Looking up a held item shares its public outpoint with the index.

**Complete my collection** assumes editions numbered from 1 through the stated supply. Totals include one lowest observed ask per listed gap among up to 100 asks. Missing supply or incomplete indexing can leave gaps unpriced. The estimate excludes fees and is separate from cash. The sales tab shows up to 30 collection sales.

Use **Wants** to follow a listing, edition or collection floor. The active deck checks watched IDs with GorillaPool every three minutes while the app is in use. The bell shows current matches, recent payments, received collectibles and sealed gifts. Control categories in **Customize deck**. These in-app alerts do not use background push.

## Development checks

Use the native development builds described in the [README](../README.md). Local builds and the Android preview default to mainnet. For testnet QA use a fresh simulator or emulator, start the development server with the override below and verify **Testnet** before importing a disposable phrase.

```sh
EXPO_PUBLIC_DEFAULT_CHAIN=test npx expo start --dev-client
npx tsc --noEmit
npx jest --watchman=false --ci --maxWorkers=3
maestro --device <device-id> test e2e/maestro/yours-demo.yaml
```

Run the Maestro flow from a fresh demo on Collection. Move the floating Expo developer button away from the top banner. The flow opens a pack, checks the reduced count, exits to setup and verifies the reset. It does not erase app data. For iOS simulator keychain tests, use a signed debug build with local ad hoc signing. Leave device authentication enabled.

Wallet-toolbox changes live in the versioned patch in `patches/`. Recheck clean installation, recovery and backup isolation whenever that dependency changes.

# Yours Wallet mobile coverage

This inventory follows all 41 page files in the Next.js prototype. It maps each page to its mobile entry point. A route match does not imply a pixel match, a verified transaction or a hosted service.

The first visit opens a labelled, disposable demo. In the table, **demo** means sample data and local actions that disappear on exit. **Live** means the wallet reads or acts on the selected network or uses a device feature. The [recovery guide](yours-wallet.md) explains the limits on older addresses.

## Wallet and collection

| Prototype page | Expo entry and behavior |
| --- | --- |
| `/` | Fresh install opens Collection in demo. Unlock returns an existing wallet to live mode. |
| `/welcome` | Demo Settings → Replay intro. Five illustrated steps lead to Catalog. |
| `/restore` | Set up wallet → Restore a wallet. Mobile phrase or key recovery, extension import, backup shares and desktop copy have separate entries. The extension importer checks the backup, previews the addresses and optionally loads view-only 1Sat collectibles. Existing mobile recovery decks can opt in from Collection. |
| `/restore/slices` | Restore a wallet → Scan backup shares. This reads the inherited Browser share format. Compatibility with other printed slices is unverified. |
| `/decks` | Tap the active avatar tab. Tap a row for a read-only preview. Choose **Switch** to activate it. The current deck is marked **Active**. Turn the textured 3D box, open the lid, draw a card, expand or change the finish. Loaded live profiles share read-only previews until lock. |
| `/collection` | Collection → album, grid or list. Search across available decks. Demo adds sealed packs and estimated value history. Open a sealed delivery directly from activity without revealing its contents first. Live uses wallet holdings. |
| `/collection/[slug]` | Open a set. Demo shows completion, filters, binder, prices, bids, watch and hide controls. Pixel Foxes counts the full supply and loads cards in batches. Live groups by collection and supports pinned sets, chosen covers and optional lookups for completion and current asks. |
| `/collection/[slug]/expansions` | Choose a release inside a demo set with expansions. |
| `/collectible/[id]` | Open a card for inspection. Demo includes rarity, provenance, offers and share sheets. Live transfers use the native collectibles flow. |
| `/folder/[id]` | Collection → Grid → Folders. Create, organize, rename or delete per deck. Demo folders can appear on the trade showcase. |
| `/coins` | Cash. Live balance, WhatsOnChain BSV/USD quote and native tokens. Testnet has a test funds label. Demo shows the whole deck, a breakdown of coins and visible collectibles, a 30-day sparkline and separate coin and card activity. |
| `/coins/[id]` | Tap an asset in Cash. Demo adds price history, asset notes and filtered activity. |
| `/coins/swap` | Cash → Swap in demo. The initial destination is BSV, or the selected coin from its detail page. Reverse the pair, check available funds and review the exact credit after the fee. The receipt and CSV include both sides. |
| `/receive` | Cash → Receive. Live uses a native payment request. Demo QR codes use the nonpayment scheme `yours-demo`. |
| `/scan` | Header scanner. Live opens the inherited scanner. Demo offers sample recipients without accessing the camera. |
| `/send` | Cash → Send or open a card. Live payments and transfers use the native wallet. Demo supports asset or USD entry, Max, notes, wrapped cards and transfers between decks. An external demo paymail or key produces a local receipt only. |
| `/activity` | Cash → All activity. Search, filter and share CSV text after confirmation. In demo mode, listing prices and offers appear as quotes and have their own CSV column. Only settled payments affect cash flow. The live list initially loads 50 records. Load all transactions for full search and CSV export. All transactions opens the native history. |
| `/activity/[id]` | Tap a record to see amounts, notes and linked sample cards or a copyable live transaction ID when available. |
| `/notifications` | The demo bell opens card, floor, drop, price and transfer alerts. A price match opens Wants. Tap one to read it or use Mark all read. Live mode shows recent wallet activity. There is no live push subscription here. |

## Market and community

| Prototype page | Expo entry and behavior |
| --- | --- |
| `/market` | Catalog. Demo includes stories, category filters, search and trending sets. Live mainnet supports 1Sat search, paging, price limits, sorting, media filters and collection queries. |
| `/market/activity` | Catalog → Activity for the sample tape. Live mainnet → Sales for recent 1Sat results. |
| `/market/buy` | Catalog → Marketplace. Browse and sort sample offers. Buy a listed card, or open a set and buy listed gaps. Live market data is read-only. |
| `/market/launchpad` | Catalog → Launchpad. Review a sample mint of up to ten packs, tear a wrapper and inspect each draw. Reopen sealed packs from the same deck during the demo. |
| `/market/launchpad/create` | Launchpad → create a sample drop with a cover, price, supply, royalty and allowlist flag. No inscription or distribution service is called. |
| `/market/trades` | Catalog → Trades. Propose, counter, accept, decline or withdraw demo trades. |
| `/offers` | Marketplace → Offers received. Select and settle sample bids or decline them. |
| `/promote` | Catalog → Promote a set. Book a sample sponsored placement. |
| `/blind` | Catalog → Blind swap. Confirm the fee and outgoing card, then inspect the draw. Demo only. |
| `/wants` | Live Catalog → Wants for foreground checks of edition targets and collection floors. Demo Decks → Wants for watch targets, ceilings and matching listings. Overlapping instructions show each card once. Hidden sets, unopened gifts and cards you hold are excluded from matches. |
| `/community` | Demo Discover, Messages and People. Tap a count to see followers or following. A name opens the collector’s profile and Message opens their conversation. The directory matches names, handles, paymail and identity keys. Live opens Messages, People and Requests. Messages includes group chats, searchable threads and workspaces with channels. |
| `/following` | Community → Following or Followers. Demo only. |
| `/chat/[handle]` | Community → Messages → conversation. Unread threads, local messages and command-based deals. Sample collectors answer requests, bids, sales and swaps. Changing decks leaves settlement with the sender. Withdrawing cancels the offer. No hosted chat transport. |
| `/u/[handle]` | Open a collector or the current showcase. Demo highlights, holdings, wants and trade folders stay local. The share action does not publish a profile URL. |

## Preferences

| Prototype page | Expo entry and behavior |
| --- | --- |
| `/settings` | Settings includes appearance, privacy, demo controls and live Browser access. |
| `/settings/backups` | Live Settings → Backup and recovery → Back up this wallet. Demo explains independent backups and shows blank cards. |
| `/settings/dev` | Demo bench offers sample balance changes, intro and card previews. Web-specific developer toggles are omitted. |
| `/settings/dev/cards` | Demo bench → Backup card templates. Trading card and foil previews have no secrets or scannable backup data. |
| `/settings/handle` | Change handle in demo. Sample pricing and availability do not reserve a real name. |
| `/settings/hidden` | Hiding a set removes it from the demo deck’s watchlist, catalog, search and marketplace. Restore it from Hidden collections. |
| `/settings/profile` | Profile and avatar in demo, native profile editor in live mode. |
| `/settings/sign-ins` | Demo sign-ins use sample sites. Live uses Connections and Browser. |

## Native interactions compared with the prototype

The comparison uses the Next.js prototype and Expo development builds on Android and iOS. The demo uses local sample records. Live transfers continue through the wallet's payment and collectible screens.

| Prototype interaction | How to try it in Expo |
| --- | --- |
| Choosing a recipient | In demo Send, type part of a name, handle, paymail or identity key. Your other decks appear first. Tap a result or enter a complete destination. Review shows the resolved address and labels external recipients. A partial match alone cannot authorize a send. |
| Album turns | Swipe either direction, tap the cover or use the arrows. The page pivots at the spine, revealing the adjacent page underneath. Drag distance controls the shadow. Short drags spring back. The open page survives a visit to a card. Reduced motion skips the turn. |
| Gift wrapping | Choose a card, Send, Wrap as a gift and a destination. Review shows the foil sealing and turning over before confirmation. Cancelling leaves the card with the sender. After confirmation another deck receives it as a sealed pack. |
| Opening a pack | Drag across the strip to separate the foil and slide the sleeve off, or tap Open pack. The same action opens a gift or a Launchpad booster. Reduced motion goes straight to the reveal. Opening a purchased booster never charges for minting again. |
| Interactive history | Drag or tap the line, use the day arrows, or adjust the value with a screen reader. A marker shows the selected day. Set Market displays daily BSV volume. Asset prices, collection estimates and the expanded Cash chart use USD. Hiding balances also hides the deck and portfolio charts. |

### Cash and transfer checks

In the fresh Flexfolio demo the whole deck is **$10,169.78**. Coins contribute $2,443.22 and visible collectibles contribute $7,726.56. The combined figure should match the Decks row. Hiding balances masks the total, breakdown and asset amounts.

Reverse the default FREE → BSV pair for this check. For the sample 1 BSV swap, the amount after the 0.25% fee is 18.57345 FREE before applying FREE's two-decimal precision. Review and settlement both use **18.57 FREE**. Starting from 11.734 BSV and 2,140 FREE, the receipt leaves 10.734 BSV and 2,158.57 FREE. Sending 0.1 BSV to Trading next leaves 10.634 BSV in Flexfolio and 0.5218 BSV in Trading. These are sample prices and balances.

## Verification

The demo flows below have been exercised across multiple runs on an Android API 36 emulator and an iPhone 17 Pro simulator on iOS 26.5. Both used isolated app storage. Run the Maestro files from a fresh demo. Move the Expo developer overlay clear of the top banner and the mint quantity controls first. These checks do not clear secure storage.

| Flow | Checks |
| --- | --- |
| [Community rows](../e2e/maestro/yours-community.yaml) | Open a profile, follow the collector, verify the count, unfollow and open the same collector with Message |
| [Chat request](../e2e/maestro/yours-chat.yaml) | Review and cancel a request, confirm it once, wait for the collector’s reply and check the new balance of 11.744 BSV. Send one sample satoshi and verify the exact amount in the conversation list |
| [Price alerts](../e2e/maestro/yours-prices.yaml) | Set a Pixel Foxes ceiling, follow the alert into Wants, remove the ceiling and check that the alert disappears |
| [Empty decks](../e2e/maestro/yours-empty.yaml) | Switch to light mode, create a deck, check its theme, then open Blind swap and Propose a trade without cards |
| [Notifications](../e2e/maestro/yours-inbox.yaml) | Open a floor update and an offer, check unread counts, mark all read, hide a set and search both catalog and marketplace |
| [Gift receipts](../e2e/maestro/yours-parcels.yaml) | Find an unopened gift by activity, open a pack other than the first in Collection and return to the filtered results |
| [Set supply](../e2e/maestro/yours-supply.yaml) | Check Pixel Foxes shows 7 of 1,000,000 collected, and the missing-only binder reports zero held on its first page |
| [Recipient search](../e2e/maestro/yours-recipients.yaml) | Partial contact lookup, external paymail, review and cancellation with no balance change |
| [History](../e2e/maestro/yours-history.yaml) | Drag across a chart, step between days, switch periods and check asset history |
| [Album](../e2e/maestro/yours-album.yaml) | Swipe forward and back and verify the open page survives card inspection |
| [Gifts](../e2e/maestro/yours-gift.yaml) | Cancel a preview, wrap a card, verify delivery to Trading, test a short drag and fully open the pack once |
| [Back navigation](../e2e/maestro/yours-back.yaml) | Inspect a card and return to the open album page, then open a chat and return to People |
| [Demo payments](../e2e/maestro/yours-cash.yaml) | Hide and show totals, verify the swap quote and both balances, reject fractional FIRE and overspending, send to Trading and check the receiving balance |
| [Community and Cash](../e2e/maestro/yours-journey.yaml) | Messages, People, Receive, activity filters, Launchpad, Trades and Marketplace |
| [Minting](../e2e/maestro/yours-mint.yaml) | Check the quantity and cost, mint once, leave a pack sealed, return to open it and verify the balance stays unchanged on opening |
| [Packs](../e2e/maestro/yours-demo.yaml) | Open a sample pack, check the card and count, exit to setup and verify a fresh demo |
| [Catalog](../e2e/maestro/yours-catalog.yaml) | Confirm a demo blind swap, inspect the result, return to the same draw, open a binder, inspect market and about tabs and open batch bids |
| [Folders](../e2e/maestro/yours-folders.yaml) | Create a folder, select a card, enable its trade showcase, open the folder and reset the demo |
| [Decks](../e2e/maestro/yours-decks.yaml) | Open a box, inspect two cards, activate Trading, Watch List and Flexfolio by row, check the absence of a Switch button, expand and select Metallic |

The [chat tests](../__tests__/yoursChat.test.ts) cover replies after switching decks, withdrawals, duplicate settlement, stale ownership, fees, swaps and read state. The [activity tests](../__tests__/yoursRecords.test.ts) check that market quotes stay separate from payments in exports.

The [demo regression tests](../__tests__/yoursDiscovery.test.ts) cover pass redemption across transfers, sealed gifts in trade proposals, read state, later acquisitions in large sets and hiding watched collections. The [payment regression tests](../__tests__/yoursPayments.test.ts) also cover first delivery of a previously unheld token, repeated credits, rejected self-payments, mistaken recipients, decimal commas, asset precision, incoming card cleanup and dollar budgets. The [trade tests](../__tests__/yoursPlay.test.ts) cover counters below one satoshi and counters the deck cannot afford.

The native checks exercise representative paths. They do not measure pixel-level similarity or exhaust every gesture and service failure. Rendered deck artwork needs visual inspection because a working accessibility tree can coexist with a blank texture. Device authentication, camera scanning, physical printing, funded signing, broadcast, backup recovery with existing history and mainnet writes still require separate testing.

### Live deck, collection and market checks

[Live tools](../e2e/maestro/yours-live-tools.yaml) runs on an English-language, disposable mainnet deck with a loaded wallet history. It switches the Cash unit back to Auto. On Android API 36 and iOS 26.5 it covered the seven-day portfolio, saved request navigation, duplicates, favorites, sales, Wants and deck settings. Both devices also rendered the Plum, Prism and Foil deck design. A separate public listing lookup returned the same asking price on both devices and triggered an in-app Want match.

[Delivery tests](../__tests__/collectiblesModel.test.ts) exercise a wrapped and unwrapped ordinal using isolated wallet fixtures. No mainnet collectible was purchased or moved. Receiving an actual gift over the message service, protected-deck authentication on physical devices, the artwork handoff and playback of owned media still need device checks. See [the wallet guide](yours-wallet.md#personalize-a-live-wallet) for privacy, service limits and ownership semantics.

### Mainnet payment check

Development builds on an Android API 36 emulator and iOS 26.5 simulator used independent mainnet wallets alongside disposable testnet profiles. Only public receiving details were shared. Neither seed phrases nor transaction identifiers belong in test fixtures.

- The identity QR codes were decoded and matched across a cold launch. Both wallets credited a 35-satoshi identity payment. The iOS credit appeared in the ledger without a full-screen receipt. The updated receive screen subscribes to accepted outputs from direct and inbox delivery. [Regression tests](../__tests__/yoursCredit.test.ts) exercise both paths, duplicate delivery, wrong-wallet isolation and failure. A new live identity payment after this fix remains untested.
- One explicitly approved Android payment spent 35 sats. The serialized transaction contained a single 15-sat output to the iOS receiving address, with a 20-sat fee. iOS credited it and both devices showed the same transaction ID. After relaunch, Android showed 0 sats and iOS showed 50 sats. This verifies payment delivery and accounting. It does not establish block confirmation or funded recovery.
- The [payment guard check](../e2e/maestro/yours-payment-guards.yaml) starts in Collection on a dedicated QA wallet with less than 1,000 sats. Both devices blocked a testnet address at entry and disabled submission for a separate, over-budget mainnet request. The check uses public fixture addresses and stops before submission. Never point automation at a personal wallet.
- The [network isolation check](../e2e/maestro/yours-network-isolation.yaml) masked the balance and activity amounts, switched to an empty testnet deck, then returned to the original mainnet records on both devices. An iOS development URL launch triggered an Expo app-context crash on opening Decks. The check passed after [launching normally](development.md#troubleshooting). The crash has not been ruled out in other builds.
- The [offline payment tests](../__tests__/yoursPaymentReview.test.ts) cover exact QR amounts, wrong networks, recipient filtering, ambiguous responses, signed output scripts and input validation. The separate [profile checks](../__tests__/yoursIndependent.test.ts) verify that restored and newly created wallets retain independent identities.

The faucet returned an error during this run. No testnet funds were obtained. A physical-device security check, funded restore into a fresh installation and end-to-end migration of legacy extension funds remain open.

### Android preview 4

The [signed APK](https://github.com/vincemedia/yours-wallet-expo/releases/tag/v1.8.1-preview.4) uses version code 4 and the same signing certificate as the previous previews. Its bundled catalog contains 20 Pixel Foxes and 25 Counterfeit Rares, plus thumbnails and covers. On an Android API 36 emulator, a fresh install opened in Demo. The [first-launch check](../e2e/maestro/yours-demo.yaml) opened a sealed gift and reset the sample wallet. The [mint check](../e2e/maestro/yours-mint.yaml) bought a pack with sample funds, reopened it and inspected the cards.

Earlier Android and iOS development checks covered [network selection](../e2e/maestro/yours-network.yaml). The following testnet results are from earlier builds.

### Testnet check

On the signed Android preview and the iOS development build, a new disposable Yours phrase was restored on testnet after checking the address preview. Cash showed 0 BSV and a WhatsOnChain quote. The [live navigation check](../e2e/maestro/yours-testnet.yaml) starts there, enters a fresh three-pack demo, exits to the empty real deck and opens Browser. Returning with its wallet icon preserved the zero testnet balance and quote, with no sample activity. No funds were sent.

The [independent wallet check](../e2e/maestro/yours-profiles.yaml) starts after importing a second disposable phrase. It creates a folder in Wallet 2, switches to Deck 1, checks the folder is absent, switches back and checks the folder and zero balance. This passed on both platforms with empty wallets. This covers local folder isolation and navigation. It cannot verify the recovery of previously funded wallets.

During the Android run the browser's testnet app directory could not find a host for `ls_apps`. The start page offered **Try again** after the first failure. A manual retry also failed while the trackers were backing off. Returning to Cash preserved the testnet balance and quote. Discovery of listed dApps remains unverified. The [directory tests](../__tests__/appDirectory.test.ts) cover both automatic and manual recovery without switching networks. The iOS build omits this directory. The wallet also logged a remote message retrieval failure. Live message delivery remains unverified. Demo conversations use local fixtures.

### Artwork and performance

The demo reuses bundled card metadata and recalculates collection values when ownership or visibility changes. Deck boxes skip a repeat texture upload when the cover and visible cards have already rendered. The simulator checks included visual inspection of the deck textures. Metro still reported occasional JavaScript pauses of several hundred milliseconds with both development builds running. Release performance on physical devices remains unmeasured.

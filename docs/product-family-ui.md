# Yours on mobile and in the browser

This comparison covers the Expo app and the [Yours browser extension](https://github.com/vincemedia/yours-wallet-browser-extension/tree/ux-refresh). The same labels should mean the same thing wherever you open Yours.

| Task | Where the interfaces differed | How it works now |
| --- | --- | --- |
| Start exploring | The extension demo opened Catalog while mobile opened Collection. | Start in Collection. A labelled demo uses sample funds. Setup explains which network uses real BSV. |
| Create or recover a wallet | Account, deck and wallet appeared interchangeably in menus. | **Create a wallet** and **Restore a wallet** handle setup. **New deck** adds a deck. Mobile tells you whether a new deck shares a recovery phrase or needs a separate backup. |
| Check another collection | Tapping a mobile deck row switched wallets. Preview required a long press. | In Decks, select the deck to preview it. **Switch** changes the active wallet. **Active** confirms the result. The extension’s header switcher remains a shortcut for changing accounts. |
| Find a card | Search controls, empty states and browsing options differed. | Both support Album, Grid and List. Empty decks share artwork. Clearing a search lets you get back to the collection. |
| Move between screens | Mobile opened a second tab bar on wallet details. Settings appeared twice. | One mobile tab bar leads to the main destinations. Detail screens have Back. The header opens Settings. |
| Review requests | Messages, payment requests and saved QR codes were difficult to distinguish on mobile. | **Community → Requests** is for incoming requests and invitations. **Cash → Saved requests** holds QR codes you created. |
| Review a payment | The extension shortened recipients, making the final destination difficult to check. | The extension shows the deck, network, full recipient and amount. Cancel gets keyboard focus. Escape returns to editing before submission. |
| Publish a profile | The extension could skip its fee warning. | Review the public change and the fee warning before approving publication. |
| Secure the wallet | Mobile settings used Apple-specific language on Android. Backup terminology differed. | **Back up this wallet** describes the action. Mobile **Device security** uses device unlock. The extension keeps password, auto-lock and USB controls. The security checkup lists each action once, with progress in the heading. Mobile diagnostics and logs are for development builds. |

## Where the platforms differ

- Both open the sample wallet on first launch. Mobile chooses a network in setup. The extension chooses it during creation or recovery. Leaving a demo discards its sample changes.
- Mobile keeps **Community** for encrypted messages, contacts and requests. The live extension keeps **Apps** for site connections and browser tools. Both put **Collection** in the middle.
- Mobile uses touch, the system Back gesture, camera scanning and device authentication. The extension supports the popup, side panel, full tab, keyboard navigation and site permission windows.
- Recovery methods depend on the originating wallet. Read the [compatibility guide](yours-wallet.md#extension-compatibility) before importing. A visible card can be a read-only preview. Seeing it does not establish that the current deck can transfer it.

## Checks for future changes

1. Open a fresh demo. Preview another deck, go back and verify the active deck stayed the same. Switch explicitly and check the new name.
2. Search for a missing card. Clear the query, open an album page and return from another main tab. Switch decks and check that the previous deck’s search and selection are gone.
3. On a disposable mobile wallet, visit Messages, People and Requests. Check Back from a conversation, contact list and Device security. Keep the system gesture area clear.
4. In a narrow extension popup, open the deck menu by keyboard, dismiss it with Escape and check that focus returns. Review a payment and a profile update, then cancel each. No signature or broadcast should occur.

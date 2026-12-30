/**
 * Send and Burn, each confirmed before anything is spent. A port of desktop's
 * CollectibleActions.tsx, as bottom sheets.
 *
 * Send is two steps: who (a contact, an identifier or a BSV address, in the same recipient field
 * Pay uses, with its QR button), then a review (what, to whom, how it gets there, the network fee)
 * with Send on its own button. Burn says what it means, then the burn word (in the app's language,
 * or "burn") or the item's name must be typed to unlock the button.
 *
 * Both are drawn inside the item viewer, so they sit over it.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import * as Clipboard from 'expo-clipboard'
import { importSigil, sigilAddress, twetchCollections } from './sigilImport'
import { showToast } from '@bsv/expo-wallet-toolbox/ui/components/ui/Toast'
import { StatusBar } from 'expo-status-bar'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import type { WalletInterface } from '@bsv/sdk'
import { useTheme } from '@bsv/expo-wallet-toolbox/core/theme/ThemeContext'
import { radii, spacing, typography } from '@bsv/expo-wallet-toolbox/core/theme/tokens'
import type { AppChain } from '@bsv/expo-wallet-toolbox/core/networks'
import Sheet from '@bsv/expo-wallet-toolbox/ui/components/ui/Sheet'
import { Button } from '@bsv/expo-wallet-toolbox/ui/components/ui/Button'
import { confirmPaymentAuth } from '@bsv/expo-wallet-toolbox/ui/components/ui/paymentAuthGate'
import { RecipientKey } from '@/components/yours/RecipientKey'
import RecipientField, { type RecipientRow } from '@bsv/expo-wallet-toolbox/ui/components/pay/RecipientField'
import { useRecipientInput } from '@bsv/expo-wallet-toolbox/ui/components/pay/useRecipientInput'
import QRScanner from '@bsv/expo-wallet-toolbox/ui/components/QRScanner'
import { useContactsStore } from '@bsv/expo-wallet-toolbox/ui/hooks/useContactsStore'
import { useWallet } from '@bsv/expo-wallet-toolbox/core/context/WalletContext'
import type { ContactRow } from '@bsv/expo-wallet-toolbox/core/contacts/contactsStore'
import { shortRecipient } from '@bsv/expo-wallet-toolbox/core/services/recipientCheck'
import { DEFAULT_FEE_RATE } from '@bsv/expo-wallet-toolbox/core/pay/payPreview'
import {
  burnConfirmed,
  displayName,
  estimateMoveFee,
  type Collectible
} from '@bsv/expo-wallet-toolbox/core/collectibles/collectiblesModel'
import {
  burnCollectible,
  deliverCollectible,
  sendToAddress,
  sendToIdentity,
  type Inbox,
  type PendingDelivery
} from '@bsv/expo-wallet-toolbox/core/collectibles/collectiblesWallet'
import { CONTRACT_PUSH_BYTES } from '@bsv/expo-wallet-toolbox/core/collectibles/sigil'
import { burnAddress, burnScript } from '@bsv/expo-wallet-toolbox/core/collectibles/ordinals'
import { CollectibleImage } from './CollectibleImage'
import { monoFont, nameAlign } from './CollectiblesParts'

const now = () => Date.now()

type Target = { kind: 'identity' | 'address'; recipient: string; name: string }

/** The item being acted on: its picture, name, collection and number. */
function Thing({ item, chain }: { item: Collectible; chain: AppChain }) {
  const { colors } = useTheme()
  const { i18n } = useTranslation()
  return (
    <View style={[styles.thing, { backgroundColor: colors.fillTertiary }]}>
      <View style={styles.thingImage}>
        <CollectibleImage item={item} chain={chain} radius={10} />
      </View>
      <View style={styles.flex}>
        <Text style={[styles.thingTitle, nameAlign, { color: colors.textPrimary }]}>{displayName(item)}</Text>
        <Text style={[styles.thingSub, nameAlign, { color: colors.textSecondary }]} numberOfLines={1}>
          {item.collectionName}
          {item.number !== undefined ? ` · #${item.number.toLocaleString(i18n.language)}` : ''}
        </Text>
      </View>
    </View>
  )
}

/** Plain, localised copy for a failed send or burn (the wallet's own messages are English). */
function failureText(error: unknown, fallback: string, t: (key: string) => string): string {
  const message = (error as Error)?.message ?? ''
  if (/doesn't match|doesn't know how/i.test(message)) return t('collect_cant_move')
  return fallback
}

export function SendCollectibleSheet({
  item,
  chain,
  wallet,
  originator,
  getInbox,
  onClose,
  onSent,
  addPending
}: {
  item: Collectible | null
  chain: AppChain
  wallet: WalletInterface | undefined
  originator: string
  getInbox: () => Promise<Inbox | null>
  onClose: () => void
  /** after it went: the item, and what to tell the person (a toast) */
  onSent: (item: Collectible, message: { text: string; type: 'success' | 'info' }) => void
  addPending: (row: PendingDelivery) => Promise<void>
}) {
  const { t } = useTranslation()
  const { colors } = useTheme()
  const { walletUserId } = useWallet()
  const contactsStore = useContactsStore()
  const open = !!item
  const [step, setStep] = useState<'who' | 'review'>('who')
  const [gift, wrap] = useState(false)
  const [target, setTarget] = useState<Target | null>(null)
  const [problem, setProblem] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [ownKey, setOwnKey] = useState('')
  const [contacts, setContacts] = useState<ContactRow[]>([])
  const recipient = useRecipientInput({ wallet, adminOriginator: originator })

  // A fresh start each time it opens (React's "adjust state when a prop changes" pattern).
  const session = item?.outpoint ?? null
  const [shownSession, setShownSession] = useState(session)
  if (session !== shownSession) {
    setShownSession(session)
    if (session) {
      wrap(false)
      setStep('who')
      setTarget(null)
      setProblem('')
      setError('')
      setBusy(false)
      recipient.clearRecipient()
    }
  }

  useEffect(() => {
    if (!open || !wallet || ownKey) return
    wallet.getPublicKey({ identityKey: true }, originator).then(
      result => setOwnKey(result.publicKey),
      () => {}
    )
  }, [open, wallet, originator, ownKey])

  // Contacts first, as Pay shows them: every one on an empty field, matches as it's typed.
  const contactsWanted = open && !!contactsStore && walletUserId !== null && !recipient.selectedIdentity && !recipient.target
  useEffect(() => {
    if (!contactsWanted || !contactsStore || walletUserId === null) return
    let cancelled = false
    void contactsStore.searchContacts(walletUserId, recipient.inputText).then(rows => {
      if (!cancelled) setContacts(rows.filter(row => row.identityKey.toLowerCase() !== ownKey.toLowerCase()))
    })
    return () => {
      cancelled = true
    }
  }, [contactsWanted, contactsStore, walletUserId, recipient.inputText, ownKey])

  const rows = useMemo((): RecipientRow[] => {
    const contactRows: RecipientRow[] = (contactsWanted ? contacts : []).map(c => ({
      identityKey: c.identityKey,
      name: c.name,
      avatarURL: c.cachedAvatarUrl ?? '',
      abbreviatedKey: shortRecipient(c.identityKey),
      badgeIconURL: '',
      badgeLabel: '',
      badgeClickURL: '',
      ...(c.cachedHandle ? { secondaryLine: c.cachedHandle } : {})
    }))
    const seen = new Set(contactRows.map(row => row.identityKey))
    return [...contactRows, ...recipient.searchResults.filter(row => !seen.has(row.identityKey))]
  }, [contacts, contactsWanted, recipient.searchResults])

  const fee = item ? estimateMoveFee(item.lockingScript.length / 2, DEFAULT_FEE_RATE, item.sigil ? CONTRACT_PUSH_BYTES : 0) : 0

  // Toolbox 2 can resolve legacy Paymail for BSV payments only.
  const paymailOnly = recipient.target?.kind === 'paymail'
  const checkingPaymail = !recipient.target && recipient.paymailCheck.state === 'checking'
  const recipientProblem = paymailOnly ? t('collect_send_who_invalid') : problem

  const choose = async () => {
    const picked = recipient.target
    setError('')
    if (!picked || picked.kind === 'paymail') {
      setProblem(t('collect_send_who_enter'))
      return
    }
    if (picked.kind === 'address') {
      setProblem('')
      setTarget({ kind: 'address', recipient: picked.address, name: shortRecipient(picked.address) })
      setStep('review')
      return
    }
    const key = picked.identityKey
    if (ownKey && key.toLowerCase() === ownKey.toLowerCase()) {
      setProblem(t('collect_send_self'))
      return
    }
    const inbox = await getInbox().catch(() => null)
    if (!inbox) {
      setProblem(t('collect_send_needs_messagebox'))
      return
    }
    let saved: string | undefined = recipient.selectedIdentity?.name || undefined
    if (!saved && contactsStore && walletUserId !== null) {
      const match = (await contactsStore.searchContacts(walletUserId, key).catch(() => [] as ContactRow[])).find(
        row => row.identityKey.toLowerCase() === key.toLowerCase()
      )
      saved = match?.name
    }
    setProblem('')
    setTarget({ kind: 'identity', recipient: key, name: saved || shortRecipient(key) })
    setStep('review')
  }

  const send = async () => {
    if (!item || !target || !wallet || busy) return
    setBusy(true)
    setError('')
    try {
      if (!(await confirmPaymentAuth({ satoshis: item.satoshis + fee, kind: 'send' }))) return
      let message = { text: t('collect_sent_toast', { name: item.name, who: target.name }), type: 'success' as 'success' | 'info' }
      if (target.kind === 'address') {
        await sendToAddress({ wallet, originator, item, address: target.recipient })
      } else {
        const result = await sendToIdentity({ wallet, originator, item, recipient: target.recipient })
        // On chain now: keep the delivery until their message box has it.
        if (gift) result.delivery.gift = true
        const row: PendingDelivery = { recipient: target.recipient, delivery: result.delivery, txid: result.txid, createdAt: now() }
        try {
          const inbox = await getInbox()
          if (!inbox) throw new Error('no message box')
          await deliverCollectible(inbox, target.recipient, result.delivery)
        } catch {
          await addPending(row)
          message = { text: t('collect_sent_undelivered', { who: target.name }), type: 'info' }
        }
      }
      onSent(item, message)
    } catch (e) {
      console.warn('[collectibles] send failed', (e as Error)?.message)
      setError(failureText(e, t('collect_send_failed'), t))
    } finally {
      setBusy(false)
    }
  }

  const who = (
    <>
      {item && <Thing item={item} chain={chain} />}
      <View style={styles.field}>
        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{t('collect_send_who_label')}</Text>
        <RecipientField
          selectedIdentity={recipient.selectedIdentity}
          inputText={recipient.inputText}
          target={paymailOnly ? null : recipient.target}
          paymailCheck={recipient.paymailCheck}
          onRetryPaymailCheck={recipient.retryPaymailCheck}
          inlineError={recipient.inlineError}
          isSearching={recipient.isSearching}
          searchResults={rows}
          colors={colors}
          t={t}
          onChangeText={text => {
            setProblem('')
            recipient.onChangeText(text)
          }}
          onSelectIdentity={identity => {
            setProblem('')
            recipient.selectIdentity(identity)
          }}
          onClear={() => {
            setProblem('')
            recipient.clearRecipient()
          }}
          onOpenScanner={recipient.openScanner}
          recentLabel={t('contacts_recent')}
          statusOverride={recipientProblem ? { text: recipientProblem, tone: 'error' } : undefined}
        />
        {!problem && !recipient.target && !recipient.inlineError ? (
          <Text style={[styles.help, { color: colors.textSecondary }]}>{t('collect_send_who_help')}</Text>
        ) : null}
      </View>
    </>
  )

  const review = item && target && (
    <>
      <Thing item={item} chain={chain} />
      <View style={styles.dl}>
        <ReviewRow term={t('collect_review_to')}>
          {target.kind === 'identity' ? (
            <>
              {target.name !== shortRecipient(target.recipient) && target.name !== target.recipient && (
                <Text style={[styles.ddStrong, { color: colors.textPrimary }]}>{target.name}</Text>
              )}
              <RecipientKey identityKey={target.recipient} />
            </>
          ) : (
            <>
              <Text style={[styles.ddStrong, { color: colors.textPrimary }]}>{target.name}</Text>
              <Text style={[styles.ddMono, { color: colors.textSecondary }]} selectable>
                {target.recipient}
              </Text>
            </>
          )}
        </ReviewRow>
        <ReviewRow term={t('collect_review_how')}>
          <Text style={[styles.dd, { color: colors.textPrimary }]}>
            {target.kind === 'identity' ? t('collect_review_how_identity') : t('collect_review_how_address')}
          </Text>
        </ReviewRow>
        {target.kind === 'identity' && (
          <Pressable disabled={busy} accessibilityRole="checkbox" accessibilityState={{checked: gift}}
            onPress={() => wrap(!gift)} style={[styles.warning, { backgroundColor: colors.fillTertiary }]}>
            <Ionicons name={gift ? 'checkbox' : 'square-outline'} size={22} color={colors.textPrimary} />
            <View style={{flex:1, gap:4}}>
              <Text style={[styles.ddStrong, {color:colors.textPrimary}]}>Wrap as a gift</Text>
              <Text style={[styles.help, {color:colors.textSecondary}]}>Yours opens this with a tear. The recipient owns it on delivery. Other viewers can show it immediately.</Text>
            </View>
          </Pressable>
        )}
        <ReviewRow term={t('collect_review_fee')}>
          <Text style={[styles.dd, { color: colors.textPrimary }]}>{t('collect_review_fee_value', { count: fee })}</Text>
        </ReviewRow>
      </View>
      {(target.kind === 'address' || item.sigil) && (
        <View style={[styles.warning, { backgroundColor: colors.fillTertiary }]}>
          <Ionicons name="information-circle-outline" size={18} color={colors.warning} />
          <Text style={[styles.warningText, { color: colors.textPrimary }]}>{item.sigil ? t('collect_twetch_warning', { amount: item.satoshis }) : t('collect_review_address_warning')}</Text>
        </View>
      )}
      <Text style={[styles.help, { color: colors.textSecondary }]}>{t('collect_review_final')}</Text>
      {error ? (
        <Text style={[styles.error, { color: colors.error }]} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </>
  )

  return (
    <>
      <Sheet
        visible={open}
        onClose={() => !busy && onClose()}
        title={step === 'who' ? t('collect_send_title') : t('collect_review_title')}
        onBack={step === 'review' && !busy ? () => (setStep('who'), setError('')) : undefined}
        heightPercent={0.9}
      >
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {step === 'who' ? who : review}
        </ScrollView>
        <View style={styles.footer}>
          {step === 'who' ? (
            <Button
              label={t('collect_continue')}
              onPress={() => void choose()}
              disabled={!recipient.inputText.trim() || paymailOnly || checkingPaymail}
              fullWidth
            />
          ) : (
            <Button
              label={busy ? t('collect_sending') : t('collect_send_to', { who: target?.name ?? '' })}
              icon="paper-plane-outline"
              onPress={() => void send()}
              loading={busy}
              disabled={!wallet}
              fullWidth
            />
          )}
        </View>
      </Sheet>
      <Modal
        visible={recipient.scannerVisible}
        animationType="slide"
        onRequestClose={() => recipient.setScannerVisible(false)}
        statusBarTranslucent
      >
        <StatusBar style="light" />
        <QRScanner
          multiScan
          onScan={recipient.onScan}
          onClose={() => recipient.setScannerVisible(false)}
          hintText={t('scan_recipient_hint')}
        />
      </Modal>
    </>
  )
}

function ReviewRow({ term, children }: { term: string; children: React.ReactNode }) {
  const { colors } = useTheme()
  return (
    <View style={[styles.row, { borderBottomColor: colors.hairline }]}>
      <Text style={[styles.dt, { color: colors.textSecondary }]}>{term}</Text>
      <View style={styles.flex}>{children}</View>
    </View>
  )
}

export function BurnCollectibleSheet({
  item,
  chain,
  wallet,
  originator,
  onClose,
  onBurned
}: {
  item: Collectible | null
  chain: AppChain
  wallet: WalletInterface | undefined
  originator: string
  onClose: () => void
  onBurned: (item: Collectible, message: { text: string; type: 'success' }) => void
}) {
  const { t } = useTranslation()
  const { colors } = useTheme()
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef<TextInput>(null)
  const open = !!item
  const word = t('collect_burn_word')
  // A fresh start each time it opens.
  const session = item?.outpoint ?? null
  const [shownSession, setShownSession] = useState(session)
  if (session !== shownSession) {
    setShownSession(session)
    if (session) {
      setTyped('')
      setError('')
      setBusy(false)
    }
  }
  const fee = estimateMoveFee(burnScript().length / 2, DEFAULT_FEE_RATE, item?.sigil ? CONTRACT_PUSH_BYTES : 0)
  const can = !!item && burnConfirmed(typed, [item.name, displayName(item)], [word]) && !busy && !!wallet

  const burn = async () => {
    if (!can || !item || !wallet) return
    setBusy(true)
    setError('')
    try {
      if (!(await confirmPaymentAuth({ satoshis: item.satoshis + fee, kind: 'send' }))) return
      await burnCollectible({ wallet, originator, item })
      onBurned(item, { text: t('collect_burned_toast', { name: item.name }), type: 'success' })
    } catch (e) {
      console.warn('[collectibles] burn failed', (e as Error)?.message)
      setError(failureText(e, t('collect_burn_failed'), t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet visible={open} onClose={() => !busy && onClose()} fitContent heightPercent={0.9} onOpenComplete={() => inputRef.current?.focus()}>
      {item ? (
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.burnIcon} importantForAccessibility="no-hide-descendants">
            <Ionicons name="flame-outline" size={32} color={colors.error} />
          </View>
          <Text style={[styles.burnTitle, { color: colors.textPrimary }]} accessibilityRole="header">
            {t('collect_burn_title', { name: `⁨${displayName(item)}⁩` })}
          </Text>
          <Thing item={item} chain={chain} />
          <Text selectable style={[styles.ddMono, { color: colors.textPrimary }]}>{burnAddress(chain === 'main')}</Text>
          <View style={styles.burnList}>
            {[t('collect_burn_gone', { sats: item.satoshis }), t('collect_burn_no_undo'), t('collect_burn_fee', { count: fee })].map((text, index) => (
              <View key={index} style={styles.burnLine}>
                <Ionicons
                  name={index < 2 ? 'close-circle' : 'information-circle-outline'}
                  size={18}
                  color={index < 2 ? colors.error : colors.textSecondary}
                />
                <Text style={[styles.dd, styles.flex, { color: colors.textPrimary }]}>{text}</Text>
              </View>
            ))}
          </View>
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{t('collect_burn_type_word', { word })}</Text>
          <TextInput
            ref={inputRef}
            value={typed}
            onChangeText={setTyped}
            editable={!busy}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            autoComplete="off"
            returnKeyType="done"
            onSubmitEditing={() => void burn()}
            accessibilityLabel={t('collect_burn_type_word', { word })}
            style={[styles.input, { color: colors.textPrimary, backgroundColor: colors.fill }]}
          />
          {error ? (
            <Text style={[styles.error, { color: colors.error }]} accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          <View style={styles.burnActions}>
            <Button label={t('collect_cancel')} variant="secondary" onPress={onClose} disabled={busy} style={styles.flex} />
            <Button
              label={busy ? t('collect_burning') : t('collect_burn_confirm')}
              variant="destructive"
              icon="flame-outline"
              onPress={() => void burn()}
              disabled={!can}
              loading={busy}
              style={styles.flex}
            />
          </View>
        </ScrollView>
      ) : null}
    </Sheet>
  )
}

export function ReceiveCollectibleSheet({ wallet, originator, chain, identityKey, onShowIdentifier, onClose, onImported }: {
  wallet: WalletInterface
  originator: string
  chain: AppChain
  /** this profile's identifier, for whoever is sending from a wallet */
  identityKey: string
  /** opens the identifier's own screen (QR code, share) */
  onShowIdentifier: () => void
  onClose: () => void
  onImported: () => void
}) {
  const { t } = useTranslation()
  const { colors } = useTheme()
  const [expanded, setExpanded] = useState(false)
  const [catalogue, setCatalogue] = useState<Awaited<ReturnType<typeof twetchCollections>>>([])
  const [query, setQuery] = useState('')
  const [contract, setContract] = useState('')
  const [serial, setSerial] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)
  const matches = catalogue.filter(row => row.name.toLowerCase().includes(query.trim().toLowerCase()))
  const location = chain === 'main'
    ? contract && /^\d{1,9}$/.test(serial) ? { contract, number: Number(serial) } : ''
    : serial.trim()
  const [destination, setDestination] = useState<{ wallet: WalletInterface; chain: AppChain; address: string }>()
  const address = destination?.wallet === wallet && destination.chain === chain ? destination.address : ''
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!expanded) return
    const controller = new AbortController()
    let active = true
    if (chain === 'main') {
      void twetchCollections(controller.signal).then(
        rows => { if (active) setCatalogue(rows) },
        () => { if (active) setFailed(true) }
      )
    }
    void sigilAddress(wallet, originator, chain).then(
      address => { if (active) setDestination({ wallet, chain, address }) },
      () => { if (active) setFailed(true) }
    )
    return () => { active = false; controller.abort() }
  }, [wallet, originator, chain, expanded, attempt])

  const receive = async () => {
    if (busy || !address || !location) return
    setBusy(true)
    setError(false)
    try {
      await importSigil(wallet, originator, chain, location)
      onImported()
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }
  const copy = async (text: string) => {
    try {
      await Clipboard.setStringAsync(text)
      showToast(t('collect_copied'), { type: 'success' })
    } catch {
      showToast(t('collect_copy_failed'), { type: 'error' })
    }
  }
  return (
    <Sheet visible onClose={() => !busy && onClose()} fitContent heightPercent={0.9}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text accessibilityRole="header" style={[styles.burnTitle, { color: colors.textPrimary }]}>{t('collect_receive_title')}</Text>
        <View style={styles.field}>
          <Text style={[styles.ddStrong, { color: colors.textPrimary }]}>{t('collect_receive_wallet')}</Text>
          <Text style={[styles.dd, { color: colors.textSecondary }]}>{t('collect_receive_wallet_body')}</Text>
          {!!identityKey && (
            <Text style={[styles.ddMono, { color: colors.textPrimary }]} accessibilityLabel={identityKey}>
              {identityKey.slice(0, 14)}…{identityKey.slice(-10)}
            </Text>
          )}
          <Button label={t('collect_receive_copy_id')} icon="copy-outline" disabled={!identityKey || busy} onPress={() => void copy(identityKey)} />
          <Button label={t('collect_receive_show_qr')} icon="qr-code-outline" variant="secondary" disabled={busy} onPress={onShowIdentifier} />
        </View>
        <View style={[styles.field, { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.fill, paddingTop: spacing.md }]}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded }} disabled={busy}
            style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }} onPress={() => {setFailed(false); setExpanded(!expanded)}}>
            <Text style={[styles.ddStrong, { flex: 1, color: colors.textPrimary }]}>{chain === 'main' ? t('collect_receive_twetch') : 'Sigil'}</Text>
            <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textSecondary} />
          </Pressable>
          {expanded && (
            <>
              <Text style={[styles.dd, { color: colors.textSecondary }]}>{chain === 'main' ? t('collect_sigil_help') : 'Sigil · txid:vout'}</Text>
              <Text selectable style={[styles.ddMono, { color: colors.textPrimary }]}>{address}</Text>
              <Button variant="secondary" size="small" icon="copy-outline" label={t('collect_sigil_copy')} disabled={!address} onPress={() => void copy(address)} style={styles.stepButton} />
              {failed && <Button variant="secondary" label={t('collect_try_again')} onPress={() => {setFailed(false); setAttempt(attempt + 1)}} />}
              {chain === 'main' && (
                <>
                  <TextInput value={query} editable={!busy} autoCorrect={false}
                    onChangeText={value => { setQuery(value); setContract(''); setError(false) }}
                    placeholder={t('collect_search_collections')} accessibilityLabel={t('collect_search_collections')}
                    placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.textPrimary, backgroundColor: colors.fill }]} />
                  {!contract && <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{ maxHeight: 160 }}>{matches.map(row => (
                    <Pressable key={row.id} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}
                      onPress={() => { setContract(row.id); setQuery(row.name) }}>
                      <Text style={[styles.ddStrong, { color: colors.textPrimary }]}>{row.name}</Text>
                    </Pressable>
                  ))}</ScrollView>}
                  {!matches.length && catalogue.length > 0 && <Text style={{ color: colors.textSecondary }}>{t('collect_no_match')}</Text>}
                </>
              )}
              {(!!contract || chain !== 'main') && (
                <TextInput value={serial} editable={!busy} onChangeText={value => { setSerial(value); setError(false) }}
                  keyboardType={chain === 'main' ? 'number-pad' : 'default'} autoCapitalize="none" autoCorrect={false}
                  placeholder={chain === 'main' ? t('collect_number') : 'txid:vout'} accessibilityLabel={chain === 'main' ? t('collect_number') : 'txid:vout'}
                  placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.textPrimary, backgroundColor: colors.fill }]} />
              )}
              {error && <Text accessibilityRole="alert" style={[styles.error, { color: colors.error }]}>{t('collect_sigil_failed')}</Text>}
              <Button label={t('collect_receive_add')} disabled={!address || !location || busy} loading={busy} onPress={() => void receive()} />
            </>
          )}
        </View>
      </ScrollView>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  stepButton: { alignSelf: 'flex-start' },
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxl, gap: spacing.lg },
  footer: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxl },
  thing: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radii.lg },
  thingImage: { width: 56 },
  thingTitle: { ...typography.subhead, fontWeight: '600' },
  thingSub: { ...typography.caption1, marginTop: 2 },
  field: { gap: spacing.sm },
  fieldLabel: { ...typography.footnote, fontWeight: '500' },
  help: { ...typography.footnote },
  dl: { paddingHorizontal: spacing.xs },
  row: {
    flexDirection: 'row',
    gap: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth
  },
  dt: { ...typography.subhead, width: 104 },
  dd: { ...typography.subhead },
  ddStrong: { ...typography.subhead, fontWeight: '600' },
  ddMono: { ...typography.caption1, fontFamily: monoFont, marginTop: 2 },
  warning: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radii.lg },
  warningText: { ...typography.footnote, flex: 1 },
  error: { ...typography.footnote },
  burnIcon: { alignItems: 'center', marginTop: spacing.sm },
  burnTitle: { ...typography.title3, textAlign: 'center' },
  burnList: { gap: spacing.md },
  burnLine: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  input: { ...typography.body, minHeight: 48, borderRadius: radii.md, paddingHorizontal: spacing.md },
  burnActions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xs }
})

/**
 * Assets: everything the wallet holds in one place, by what it is rather than by when it moved.
 * BSV first, then tokens, then collections of collectibles. A row opens that asset's own detail:
 * BSV and a token expand to their figure, what is known about them and Pay / Get paid; a
 * collection opens its page. Hidden collectibles and the approvals history are linked at the end.
 *
 * The BSV figure is the one the Activity tab last showed (its cached balance), so this screen
 * never disagrees with it and reads nothing from the chain itself.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Clipboard from 'expo-clipboard'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@bsv/expo-wallet-toolbox/core/theme/ThemeContext'
import { radii, spacing, typography } from '@bsv/expo-wallet-toolbox/core/theme/tokens'
import { Button } from '@bsv/expo-wallet-toolbox/ui/components/ui/Button'
import ScreenGradient from '@bsv/expo-wallet-toolbox/ui/components/ui/ScreenGradient'
import { showToast } from '@bsv/expo-wallet-toolbox/ui/components/ui/Toast'
import { useHeaderScroll } from '@bsv/expo-wallet-toolbox/ui/components/ui/ScreenHeader'
import { useWallet } from '@bsv/expo-wallet-toolbox/core/context/WalletContext'
import { useHideBalance } from '@bsv/expo-wallet-toolbox/core/hideBalance'
import { profileScopedKey } from '@bsv/expo-wallet-toolbox/core/profiles/profileStore'
import { groupCollections } from '@bsv/expo-wallet-toolbox/core/collectibles/collectiblesModel'
import { useAssetStatus, useMandala } from '@bsv/expo-wallet-toolbox/ui/hooks/useMandala'
import { formatTokenAmountWithUnit } from '@bsv/expo-wallet-toolbox/ui/tokenFormat'
import type { TokenBalance } from '@bsv/expo-wallet-toolbox/core/mandala/runtime'
import { WalletScreenHeader } from '@/components/wallet/WalletScreenHeader'
import { WALLET_TAB_PATHS } from '@/components/wallet/walletTabs'
import { useSatsText } from '@/components/permissions/RecentRequests'
import { CollectibleImage } from '@/components/wallet/collectibles/CollectibleImage'
import { useCollectibles } from '@/components/wallet/collectibles/useCollectibles'

const HIDDEN = '•••••'

/** The balance the Activity tab last showed for this profile and network; null until read (or never shown). */
function useCachedBalance(network: string, profile: number): number | null {
  const [sats, setSats] = useState<number | null>(null)
  const key = profileScopedKey(`cached_wallet_balance_${network}`, profile)
  useFocusEffect(
    useCallback(() => {
      let alive = true
      AsyncStorage.getItem(key).then(
        raw => {
          const value = raw === null ? NaN : Number(raw)
          if (alive) setSats(Number.isFinite(value) ? value : null)
        },
        () => {}
      )
      return () => {
        alive = false
      }
    }, [key])
  )
  return sats
}

function SectionTitle({ children }: { children: string }) {
  const { colors } = useTheme()
  return (
    <Text style={[styles.section, { color: colors.textSecondary }]} accessibilityRole="header">
      {children}
    </Text>
  )
}

function Row({
  icon,
  picture,
  title,
  subtitle,
  value,
  expanded,
  onPress,
  chevron = 'forward'
}: {
  icon?: React.ComponentProps<typeof Ionicons>['name']
  picture?: React.ReactNode
  title: string
  subtitle?: string
  value?: string
  expanded?: boolean
  onPress: () => void
  chevron?: 'forward' | 'down'
}) {
  const { colors } = useTheme()
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      accessibilityLabel={[title, value, subtitle].filter(Boolean).join(', ')}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.surfaceRaisedPressed : colors.surfaceRaised }]}
    >
      {picture ?? (
        <View style={[styles.icon, { backgroundColor: colors.fillSecondary }]}>
          <Ionicons name={icon ?? 'ellipse-outline'} size={20} color={colors.textPrimary} />
        </View>
      )}
      <View style={styles.rowText}>
        <Text style={[typography.headline, { color: colors.textPrimary }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[typography.footnote, { color: colors.textSecondary }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text style={[typography.subhead, { color: colors.textPrimary, fontVariant: ['tabular-nums'] }]} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      <Ionicons
        name={chevron === 'down' ? (expanded ? 'chevron-up' : 'chevron-down') : 'chevron-forward'}
        size={16}
        color={colors.textTertiary}
      />
    </Pressable>
  )
}

function Fact({ term, value, onCopy }: { term: string; value: string; onCopy?: () => void }) {
  const { colors } = useTheme()
  const { t } = useTranslation()
  return (
    <View style={styles.fact}>
      <Text style={[typography.footnote, { color: colors.textSecondary }]}>{term}</Text>
      <Text style={[typography.footnote, styles.factValue, { color: colors.textPrimary }]} numberOfLines={1} selectable>
        {value}
      </Text>
      {onCopy ? (
        <Pressable onPress={onCopy} hitSlop={10} accessibilityRole="button" accessibilityLabel={`${t('copy')}: ${term}`}>
          <Ionicons name="copy-outline" size={16} color={colors.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  )
}

/** A token's own detail: what is known about it, its state, and Pay / Get paid in that token. */
function TokenDetail({ held }: { held: TokenBalance }) {
  const { t } = useTranslation()
  const { colors } = useTheme()
  const { status } = useAssetStatus(held.asset.assetId)
  const id = held.asset.assetId
  const copy = async () => {
    await Clipboard.setStringAsync(id)
    showToast(t('copied'), { type: 'success' })
  }
  const state = status ? (status.paused ? t('assets_token_paused') : t('assets_token_active')) : ''
  return (
    <View style={[styles.detail, { backgroundColor: colors.fillTertiary }]}>
      {!held.asset.resolved ? (
        <Text style={[typography.footnote, { color: colors.warning }]}>{t('assets_token_unresolved')}</Text>
      ) : null}
      {held.asset.issuerName ? <Fact term={t('assets_issuer')} value={held.asset.issuerName} /> : null}
      {state ? <Fact term={t('assets_status')} value={state} /> : null}
      {status && status.frozenUnits > 0n ? (
        <Fact term={t('assets_token_frozen')} value={formatTokenAmountWithUnit(status.frozenUnits, held.asset) ?? ''} />
      ) : null}
      {held.offlineUnits > 0n ? (
        <Fact term={t('assets_offline')} value={formatTokenAmountWithUnit(held.offlineUnits, held.asset) ?? ''} />
      ) : null}
      <Fact term={t('assets_asset_id')} value={`${id.slice(0, 10)}…${id.slice(-6)}`} onCopy={() => void copy()} />
      <View style={styles.actions}>
        <Button label={t('pay_direction_pay')} icon="arrow-up-outline" size="small" style={styles.flex} onPress={() => router.push(`/pay?asset=${encodeURIComponent(id)}` as never)} />
        <Button label={t('pay_direction_receive')} icon="arrow-down-outline" size="small" variant="secondary" style={styles.flex} onPress={() => router.push(`/pay?direction=get&asset=${encodeURIComponent(id)}` as never)} />
      </View>
    </View>
  )
}

export function AssetsScreen() {
  const { t, i18n } = useTranslation()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const { selectedNetwork, activeProfile } = useWallet()
  const [balanceHidden] = useHideBalance()
  const satsText = useSatsText()
  const sats = useCachedBalance(selectedNetwork, activeProfile)
  const mandala = useMandala()
  const collectibles = useCollectibles()
  const { onOpen } = collectibles
  useEffect(() => onOpen(), [onOpen])
  const collections = useMemo(() => groupCollections(collectibles.items, i18n.language), [collectibles.items, i18n.language])
  const { token } = useLocalSearchParams<{ token?: string }>()
  const [open, setOpen] = useState<string | null>(typeof token === 'string' ? 'token:' + token : null)
  const { scrolled, onScroll, scrollEventThrottle } = useHeaderScroll()
  const toggle = (key: string) => setOpen(current => (current === key ? null : key))
  const tokens = mandala.balances ?? []

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: colors.canvasBase }]}>
      <ScreenGradient from={colors.canvasTop} to={colors.canvasBase} height={360} />
      <WalletScreenHeader title={t('assets_title')} scrolled={scrolled} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxxl }]}
        onScroll={onScroll}
        scrollEventThrottle={scrollEventThrottle}
      >
        <SectionTitle>{t('assets_money')}</SectionTitle>
        <Row
          icon="logo-bitcoin"
          title="BSV"
          subtitle={t('assets_bsv_subtitle')}
          value={balanceHidden ? HIDDEN : sats === null ? '' : satsText(sats)}
          expanded={open === 'bsv'}
          chevron="down"
          onPress={() => toggle('bsv')}
        />
        {open === 'bsv' ? (
          <View style={[styles.detail, { backgroundColor: colors.fillTertiary }]}>
            <Fact term={t('assets_network')} value={selectedNetwork === 'main' ? 'Mainnet' : selectedNetwork} />
            <View style={styles.actions}>
              <Button label={t('pay_direction_pay')} icon="arrow-up-outline" size="small" style={styles.flex} onPress={() => router.push('/pay')} />
              <Button label={t('pay_direction_receive')} icon="arrow-down-outline" size="small" variant="secondary" style={styles.flex} onPress={() => router.push('/pay?direction=get' as never)} />
            </View>
          </View>
        ) : null}

        {tokens.length > 0 ? <SectionTitle>{t('assets_tokens')}</SectionTitle> : null}
        {tokens.map(held => {
          const key = `token:${held.asset.assetId}`
          return (
            <React.Fragment key={key}>
              <Row
                icon="ellipse-outline"
                title={held.asset.label}
                subtitle={held.asset.issuerName}
                value={balanceHidden ? HIDDEN : (formatTokenAmountWithUnit(held.units, held.asset) ?? '')}
                expanded={open === key}
                chevron="down"
                onPress={() => toggle(key)}
              />
              {open === key ? <TokenDetail held={held} /> : null}
            </React.Fragment>
          )
        })}

        <SectionTitle>{t('collect_title')}</SectionTitle>
        {collections.length === 0 ? (
          <Row
            icon="diamond-outline"
            title={t('collect_title')}
            subtitle={collectibles.loaded ? t('assets_no_collectibles') : undefined}
            onPress={() => router.push(WALLET_TAB_PATHS.collectibles)}
          />
        ) : (
          collections.map(collection => (
            <Row
              key={collection.id}
              picture={
                <View style={styles.cover}>
                  <CollectibleImage item={collection.cover ?? collection.items[0]} chain={collectibles.chain} radius={10} />
                </View>
              }
              title={collection.name}
              subtitle={
                collection.items.length === 1
                  ? t('collect_items_count_one')
                  : t('collect_items_count', { count: collection.items.length, n: collection.items.length.toLocaleString(i18n.language) })
              }
              onPress={() => router.push(`/collectibles/${encodeURIComponent(collection.id)}` as never)}
            />
          ))
        )}
        {collectibles.hidden.length > 0 ? (
          <Row
            icon="eye-off-outline"
            title={t('collect_hidden_title')}
            value={collectibles.hidden.length.toLocaleString(i18n.language)}
            onPress={() => router.push('/collectibles/hidden' as never)}
          />
        ) : null}

        <SectionTitle>{t('assets_history')}</SectionTitle>
        <Row icon="time-outline" title={t('assets_payments')} subtitle={t('assets_payments_subtitle')} onPress={() => router.back()} />
        <Row
          icon="create-outline"
          title={t('approvals_title')}
          subtitle={t('approvals_subtitle')}
          onPress={() => router.push('/approvals' as never)}
        />
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  section: { ...typography.sectionHeader, marginTop: spacing.lg, marginHorizontal: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radii.xl,
    minHeight: 60
  },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  cover: { width: 40, height: 40 },
  detail: { borderRadius: radii.lg, padding: spacing.md, gap: spacing.sm, marginTop: -spacing.xs },
  fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  factValue: { flex: 1, textAlign: 'right' },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  flex: { flex: 1 }
})

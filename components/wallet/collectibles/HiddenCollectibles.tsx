/**
 * Hidden items: every collectible the person hid or marked as spam, each with a way back.
 * Hiding never moves or burns anything, so everything here is still in the wallet.
 */
import React from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@bsv/expo-wallet-toolbox/core/theme/ThemeContext'
import { radii, spacing, typography } from '@bsv/expo-wallet-toolbox/core/theme/tokens'
import { Button } from '@bsv/expo-wallet-toolbox/ui/components/ui/Button'
import ScreenGradient from '@bsv/expo-wallet-toolbox/ui/components/ui/ScreenGradient'
import {
  collectionPreferenceId,
  itemPreferenceId,
  restoreAllHidden,
  setWalletPreference
} from '@bsv/expo-wallet-toolbox/core/permissions/walletPreferences'
import type { Collectible } from '@bsv/expo-wallet-toolbox/core/collectibles/collectiblesModel'
import { EmptyState } from '@/components/art/EmptyState'
import { CollectiblesArt } from '@/components/art/CollectiblesArt'
import { WalletScreenHeader } from '@/components/wallet/WalletScreenHeader'
import { CollectibleImage } from './CollectibleImage'
import { useCollectibles } from './useCollectibles'

/** Back into view: the item's own entry and its collection's, whichever kept it out. */
function show(item: Collectible) {
  for (const id of [itemPreferenceId(item.outpoint), collectionPreferenceId(item.collectionId)]) {
    setWalletPreference('hidden', id, false)
    setWalletPreference('spam', id, false)
  }
}

export function HiddenCollectibles() {
  const { t } = useTranslation()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const { hidden, chain } = useCollectibles()
  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: colors.canvasBase }]}>
      <ScreenGradient from={colors.canvasTop} to={colors.canvasBase} height={360} />
      <WalletScreenHeader title={t('collect_hidden_title')} />
      <FlatList
        data={hidden}
        keyExtractor={row => row.item.outpoint}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxxl }]}
        ListHeaderComponent={
          hidden.length > 0 ? (
            <View style={styles.top}>
              <Text style={[typography.footnote, { color: colors.textSecondary, flex: 1 }]}>{t('collect_hidden_body')}</Text>
              <Button label={t('collect_show_all')} variant="secondary" size="small" onPress={restoreAllHidden} />
            </View>
          ) : null
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <EmptyState art={<CollectiblesArt />} title={t('collect_hidden_empty')} />
          </View>
        }
        renderItem={({ item: { item, spam } }) => (
          <View style={[styles.row, { backgroundColor: colors.surfaceRaised }]}>
            <View style={styles.picture}>
              <CollectibleImage item={item} chain={chain} radius={10} />
            </View>
            <View style={styles.text}>
              <Text style={[typography.subhead, { color: colors.textPrimary, fontWeight: '600' }]} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={[typography.footnote, { color: colors.textSecondary }]} numberOfLines={1}>
                {spam ? `${t('collect_spam_tag')} · ${item.collectionName}` : item.collectionName}
              </Text>
            </View>
            <Button
              label={t('collect_show')}
              variant="secondary"
              size="small"
              onPress={() => show(item)}
              accessibilityLabel={`${t('collect_show')}: ${item.name}`}
            />
          </View>
        )}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: spacing.lg, gap: spacing.sm },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.sm },
  empty: { flex: 1, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.sm, borderRadius: radii.lg },
  picture: { width: 52, height: 52 },
  text: { flex: 1, minWidth: 0, gap: 2 }
})

/**
 * Under the balance on the Activity tab: Assets (everything held, by what it is) beside
 * Collectibles (how many, once known). Both push over the wallet, so back returns to Activity.
 */
import React from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@bsv/expo-wallet-toolbox/core/theme/ThemeContext'
import { radii, spacing, typography } from '@bsv/expo-wallet-toolbox/core/theme/tokens'
import { useCollectibles } from '@/components/wallet/collectibles/useCollectibles'
import { WALLET_TAB_PATHS } from '@/components/wallet/walletTabs'

export function CollectiblesEntry() {
  const { t } = useTranslation()
  const { colors } = useTheme()
  const { items, loaded } = useCollectibles()
  const count = loaded ? items.length : null
  const detail = count === null ? '' : count === 1 ? t('collect_items_count_one') : t('collect_items_count', { n: count })
  const tile = (key: string, icon: React.ComponentProps<typeof Ionicons>['name'], title: string, note: string, onPress: () => void) => (
    <Pressable
      key={key}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={note ? `${title}, ${note}` : title}
      style={({ pressed }) => [styles.tile, { backgroundColor: pressed ? colors.surfaceRaisedPressed : colors.surfaceRaised }]}
    >
      <View style={[styles.icon, { backgroundColor: colors.fillSecondary }]}>
        <Ionicons name={icon} size={20} color={colors.textPrimary} />
      </View>
      <View style={styles.text}>
        <Text style={[typography.headline, { color: colors.textPrimary }]} numberOfLines={1}>
          {title}
        </Text>
        {!!note && (
          <Text style={[typography.footnote, { color: colors.textSecondary }]} numberOfLines={1}>
            {note}
          </Text>
        )}
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
    </Pressable>
  )
  return (
    <View style={styles.pair}>
      {tile('assets', 'layers-outline', t('assets_title'), t('assets_entry_note'), () => router.push('/assets' as never))}
      {tile('collectibles', 'diamond-outline', t('collect_title'), detail, () => router.push(WALLET_TAB_PATHS.collectibles))}
    </View>
  )
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  tile: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.md, borderRadius: radii.xl },
  text: { flex: 1, minWidth: 0 },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }
})

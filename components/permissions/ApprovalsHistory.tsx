/**
 * Signed and approved: everything apps asked this wallet for and how it was answered, including
 * what went through without a prompt (an approval remembered earlier, or an automatic payment),
 * for the last 90 days. The same log as Sign-ins' Recent requests, here across every site and
 * sorted by what was asked: payments, signatures, identity details, or access.
 *
 * It records that a request was made and its answer, never the data that was signed.
 */
import React, { useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@bsv/expo-wallet-toolbox/core/theme/ThemeContext'
import { spacing, typography } from '@bsv/expo-wallet-toolbox/core/theme/tokens'
import ScreenGradient from '@bsv/expo-wallet-toolbox/ui/components/ui/ScreenGradient'
import { PillTabs } from '@bsv/expo-wallet-toolbox/ui/components/ui/PillTabs'
import { useHeaderScroll } from '@bsv/expo-wallet-toolbox/ui/components/ui/ScreenHeader'
import type { RequestKind } from '@bsv/expo-wallet-toolbox/core/permissions/requestLog'
import { WalletScreenHeader } from '@/components/wallet/WalletScreenHeader'
import { RecentRequests } from '@/components/permissions/RecentRequests'

export type ApprovalGroup = 'all' | 'payments' | 'signatures' | 'identity' | 'access'
export const APPROVAL_GROUPS: readonly ApprovalGroup[] = ['all', 'payments', 'signatures', 'identity', 'access']

/** Which requests each filter shows; `all` shows every kind. */
export const APPROVAL_KINDS: Record<Exclude<ApprovalGroup, 'all'>, readonly RequestKind[]> = {
  payments: ['spend'],
  signatures: ['protocol', 'counterparty'],
  identity: ['certificate'],
  access: ['basket', 'group']
}

export function ApprovalsHistory() {
  const { t } = useTranslation()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const [group, setGroup] = useState<ApprovalGroup>('all')
  const { scrolled, onScroll, scrollEventThrottle } = useHeaderScroll()
  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: colors.canvasBase }]}>
      <ScreenGradient from={colors.canvasTop} to={colors.canvasBase} height={360} />
      <WalletScreenHeader title={t('approvals_title')} scrolled={scrolled} />
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xxxl }}
        onScroll={onScroll}
        scrollEventThrottle={scrollEventThrottle}
      >
        <Text style={[styles.intro, { color: colors.textSecondary }]}>{t('approvals_intro')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <PillTabs
            tabs={APPROVAL_GROUPS.map(key => ({ key, label: t(`approvals_filter_${key}`) }))}
            value={group}
            onChange={setGroup}
            accessibilityLabel={t('approvals_filters')}
          />
        </ScrollView>
        <RecentRequests key={group} hideTitle limit={30} kinds={group === 'all' ? undefined : APPROVAL_KINDS[group]} />
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  intro: { ...typography.footnote, marginHorizontal: spacing.xl, marginBottom: spacing.md },
  chips: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md }
})

import React, { useEffect, useRef } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { MessageCircle, MessagesSquare, Plus } from 'lucide-react-native'
import { useTheme } from '@bsv/expo-wallet-toolbox/core/theme/ThemeContext'
import { typography } from '@bsv/expo-wallet-toolbox/core/theme/tokens'
import { SpaceTile } from './Avatars'
import type { Chip } from './spaceModel'

// Keep the selected workspace in view when a link or chat changes it from another screen.
export function SpaceSwitcher({ chips, active, onSelect, onAdd }: {
  chips: Chip[]
  active: string
  onSelect: (id: string) => void
  onAdd: () => void
}) {
  const { t } = useTranslation()
  const { colors } = useTheme()
  const list = useRef<ScrollView>(null)
  const offsets = useRef(new Map<string, number>())
  const reveal = () => list.current?.scrollTo({ x: Math.max(0, (offsets.current.get(active) ?? 0) - 16), animated: false })
  useEffect(reveal, [active])
  return (
    <ScrollView
      ref={list}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      onContentSizeChange={reveal}
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 12, alignItems: 'center' }}
    >
      {chips.map(chip => {
        const selected = chip.id === active
        const color = selected ? colors.accent : colors.textSecondary
        const label = chip.kind === 'dms' ? t('msg_direct_messages') : chip.kind === 'threads' ? t('msg_threads') : chip.label || t('msg_workspaces_heading')
        const Icon = chip.kind === 'dms' ? MessageCircle : MessagesSquare
        const status = [
          chip.unread ? t('msg_unread_count', { count: chip.unread }) : '',
          chip.waiting ? t('msg_waiting_preview') : '',
          chip.attention ? t('msg_someone_asks_to_join') : ''
        ].filter(Boolean)
        return (
          <Pressable
            key={chip.id}
            onLayout={e => offsets.current.set(chip.id, e.nativeEvent.layout.x)}
            accessibilityLabel={[label, ...status].join('. ')}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onSelect(chip.id)}
            style={({ pressed }) => ({
              minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6,
              borderBottomWidth: 2, borderBottomColor: selected ? color : 'transparent', opacity: pressed ? 0.6 : 1
            })}
          >
            {chip.kind === 'workspace'
              ? <SpaceTile kind="workspace" id={chip.id} name={label} icon={chip.icon} size={24} />
              : <Icon size={16} color={color} />}
            <Text numberOfLines={1} style={[typography.footnote, { color, maxWidth: 200 }]}>{label}</Text>
            {chip.unread > 0 && <Text style={[typography.footnote, { color: colors.accent }]}>{chip.unread > 99 ? '99+' : chip.unread}</Text>}
            {chip.attention && <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.accent }} />}
            {chip.waiting && <Text style={{ color }}>…</Text>}
          </Pressable>
        )
      })}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('msg_workspaces_heading')}
        onPress={onAdd}
        style={({ pressed }) => ({ flexDirection: 'row', gap: 4, alignItems: 'center', minHeight: 44, opacity: pressed ? 0.6 : 1 })}
      >
        <Plus size={16} color={colors.textSecondary} />
        <Text style={[typography.footnote, { color: colors.textSecondary }]}>{t('msg_workspaces_heading')}</Text>
      </Pressable>
    </ScrollView>
  )
}

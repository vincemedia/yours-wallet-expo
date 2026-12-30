import { showAlert } from '@bsv/expo-wallet-toolbox/ui/components/ui/AlertCard'
import React from 'react'
import type { Ionicons } from '@expo/vector-icons'
import { ActionMenuHost, showActionMenu } from '@/components/browser/ActionMenu'
import i18n from '@/context/i18n/browserTranslations'

export interface MenuItem {
  key: string
  label: string
  icon: React.ComponentProps<typeof Ionicons>['name']
  destructive?: boolean
  onPress: () => void
}

/** A quick pick shown above the list (a reaction). `label` is what is drawn, `name` what a screen reader says. */
export interface MenuChip { key: string; label: string; name: string; onPress: () => void }

export function MessagesMenuHost() {
  // only while its screen is on show: the wallet's tabs stay mounted behind each other
  return <ActionMenuHost whileFocused />
}

export function showMessagesMenu({ title, subtitle, chips = [], items }: { title?: string; subtitle?: string; chips?: MenuChip[]; items: MenuItem[] }) {
  // Destructive last, whatever order the caller gave (a stable sort).
  const ordered = [...items.filter(i => !i.destructive), ...items.filter(i => i.destructive)]
  showActionMenu({
    title: title ?? '',
    subtitle,
    chips: chips.map(c => ({ key: c.key, label: c.label, accessibilityLabel: c.name, onPress: c.onPress })),
    actions: ordered
  })
}

/** "Are you sure?" for something that can't be undone: Cancel, then the red action. */
export function confirmDestructive({ title, message, action, onConfirm }: { title: string; message?: string; action: string; onConfirm: () => void }) {
  void showAlert({
    title, message,
    buttons: [
      { text: i18n.t('msg_cancel'), style: 'cancel', key: 'cancel' },
      { text: action, style: 'destructive', key: 'confirm' }
    ]
  }).then(choice => {
    if (choice === 'confirm') onConfirm()
  })
}

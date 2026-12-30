import React from 'react'
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native'
import { Check, MessageSquare, MessageSquarePlus, Plus, Repeat2 } from 'lucide-react-native'
import { addressOf, ecosystemFor, preview, type Thread } from '@/showcase/lib/chat'
import { timeAgo } from '@/showcase/lib/format'
import { paymailFor, personaFor } from '@/showcase/lib/data/personas'
import { cardById } from './demo'
import { conversationPreview } from './chatDeals'
import { Art, Button, row, spread, T, useColors } from './UI'

export function avatar(id: string) {
  const who = personaFor(id)
  return who ? cardById(who.avatarItem ?? who.owns[0]) : undefined
}

export function CollectorRow({
  handle,
  name,
  wanted,
  profile,
  label,
  onAction
}: {
  handle: string
  name: string
  wanted: Set<string>
  profile: () => void
  label: 'Message' | 'Trade' | 'Follow' | 'Following'
  onAction: () => void
}) {
  const following = label === 'Following'
  const c = useColors()
  const { width, fontScale } = useWindowDimensions()
  const offers = personaFor(handle)?.owns.filter(id => wanted.has(id)) ?? []
  const detail = offers.length
    ? 'Holds ' + offers.length + ' you want'
    : (paymailFor(handle, name) ?? addressOf(handle))
  // Reserve space for both the name and the action before showing sample cards.
  const room = width - (following ? 365 : 345) * Math.max(fontScale, 1)
  const count = Math.max(0, Math.min(3, Math.floor(room / 22)))
  return (
    <View style={[row, styles.person, { backgroundColor: c.surface }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={['View ' + name, addressOf(handle), detail === addressOf(handle) ? undefined : detail]
          .filter(Boolean)
          .join(', ')}
        onPress={profile}
        style={({ pressed }) => [row, styles.identity, { opacity: pressed ? 0.65 : 1 }]}
      >
        <Art card={avatar(handle)} radius={21} style={styles.face} />
        <View style={styles.copy}>
          <T numberOfLines={1} size={15} weight="bold">
            {name}
          </T>
          <T numberOfLines={1} size={12} color={c.muted}>
            {detail}
          </T>
        </View>
        {offers.length > 0 && count > 0 && (
          <View style={{ flexDirection: 'row' }}>
            {offers.slice(0, count).map((id, i) => (
              <Art
                key={id}
                radius={9}
                card={cardById(id)}
                style={{ width: 34, height: 34, borderWidth: 2, borderColor: c.surface, marginLeft: i ? -11 : 0 }}
              />
            ))}
          </View>
        )}
      </Pressable>
      <Button
        small
        label={label}
        hitSlop={4}
        accessibilityLabel={(following ? 'Unfollow' : label === 'Trade' ? 'Trade with' : label) + ' ' + name}
        icon={label === 'Message' ? MessageSquare : label === 'Trade' ? Repeat2 : following ? Check : Plus}
        primary={label === 'Follow'}
        style={styles.action}
        onPress={onAction}
      />
    </View>
  )
}

export function ConversationsTitle({ count, unread, start }: { count: number; unread: number; start: () => void }) {
  const c = useColors()
  return (
    <View style={spread}>
      <View style={styles.copy}>
        <View style={row}>
          <T weight="heavy" size={17}>
            Conversations
          </T>
          {!!count && (
            <View style={{ backgroundColor: c.raised, borderRadius: 12, paddingHorizontal: 7, paddingVertical: 3 }}>
              <T weight="bold" size={11} color={c.muted}>
                {count}
              </T>
            </View>
          )}
        </View>
        {!!unread && (
          <T size={12} color={c.muted}>
            {unread} you have not opened
          </T>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="New chat"
        onPress={start}
        style={({ pressed }) => [row, { minHeight: 44, gap: 5, paddingHorizontal: 4, opacity: pressed ? 0.6 : 1 }]}
      >
        <MessageSquarePlus size={16} color={c.muted} />
        <T size={13} weight="bold" color={c.muted}>
          New
        </T>
      </Pressable>
    </View>
  )
}

export function ConversationRow({ thread, unread, open }: { thread: Thread; unread: boolean; open: () => void }) {
  const c = useColors()
  const last = preview(thread)
  const eco = ecosystemFor(thread.handle)
  const card = cardById(last?.collectibleId ?? last?.deal?.collectibleId)
  const line = (last?.from === 'me' ? 'You: ' : '') + conversationPreview(last)
  const time = last ? timeAgo(last.at) : ''
  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={[thread.name, eco.local ? undefined : eco.name, unread ? 'Unread' : undefined, line, time]
        .filter(Boolean)
        .join(', ')}
      style={({ pressed }) => [row, styles.person, { backgroundColor: pressed ? c.raised : c.surface, gap: 11 }]}
    >
      <Art card={avatar(thread.handle)} radius={22} style={{ width: 44, height: 44 }} />
      <View style={styles.copy}>
        <View style={[row, { gap: 6 }]}>
          <T weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>
            {thread.name}
          </T>
          {!eco.local && (
            <View style={{ backgroundColor: c.raised, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10 }}>
              <T size={10} weight="bold" color={c.muted}>
                {eco.alias}
              </T>
            </View>
          )}
        </View>
        <T size={12.5} numberOfLines={1} color={unread ? c.text : c.muted} weight={unread ? 'bold' : 'normal'}>
          {line}
        </T>
      </View>
      {card && <Art radius={8} card={card} style={{ width: 36, height: 36 }} />}
      <View style={{ gap: 6, alignItems: 'flex-end' }}>
        <T size={11} color={c.muted} style={{ fontVariant: ['tabular-nums'] }}>
          {time}
        </T>
        {unread && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.green }} />}
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  person: { padding: 10, borderRadius: 16, gap: 10 },
  identity: { flex: 1, minHeight: 44, gap: 11 },
  face: { width: 42, height: 42 },
  action: { paddingHorizontal: 12, gap: 6, borderRadius: 24 },
  copy: { flex: 1, minWidth: 0, gap: 2 }
})

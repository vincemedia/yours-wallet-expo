import { avatar, CollectorRow, ConversationRow, ConversationsTitle } from './CommunityRows'
import { priceMatches } from './inbox'
import { dealDescription, dealProblem, transferFor } from './chatDeals'
import { parseAmount } from './payments'
import { usePageState } from './PageState'
import React, { useState } from 'react'
import { View, Pressable, StyleSheet } from 'react-native'
import { MessageCircle, Repeat2, Share2, Target } from 'lucide-react-native'
import { matchesFor, suggestions, followersOf, activeNow, feedOf } from '@/showcase/lib/data/community'
import { paymailFor, personaFor } from '@/showcase/lib/data/personas'
import { wantsOf } from '@/showcase/lib/data/wants'
import { askingPrice, traders } from '@/showcase/lib/data/market'
import { getCollectible } from '@/showcase/lib/data/collections'
import {
  COMMANDS,
  preview,
  previewText,
  addressOf,
  parseCommand,
  whoisOf,
  isOpenKind,
  type ChatMessage
} from '@/showcase/lib/chat'
import { Art, Button, Gradient, Row, T, Small, bsv, row, useColors } from './UI'
import { Pills, Gallery, Field } from './Browse'
import { cardById } from './demo'
import { type Card } from './model'
import { threads, unreadChat } from './play'
import { type Tools, Choice } from './CollectionTools'

const items = (ids: string[]) => ids.map(cardById).filter((i): i is Card => !!i)
export function Community({ account, go, show, action, directory = false }: Tools & { directory?: boolean }) {
  const c = useColors(),
    [tab, pick] = usePageState('community', directory ? 'People' : 'Discover'),
    [query, edit] = usePageState('peopleSearch', '')
  const owned = new Set(account.owns),
    wanted = new Set(account.wants)
  const matches = tab === 'Discover' ? matchesFor(owned, wanted) : [],
    collectors = tab === 'Discover' ? suggestions(owned, wanted, account.following) : []
  const profile = (id: string, title: string) => go({ kind: 'person', id, title })
  const chat = (id: string, title: string) => go({ kind: 'chat', id, title })
  const following = account.following
  const followers = followersOf(account.handle.split('@')[0])
  const needle = query.trim().toLowerCase()
  const people =
    tab !== 'People'
      ? []
      : traders.filter(
          t =>
            !needle ||
            [t.name, addressOf(t.handle), paymailFor(t.handle, t.name), personaFor(t.handle)?.identityKey].some(v =>
              v?.toLowerCase().includes(needle)
            )
        )
  const priceCount = tab === 'Discover' ? priceMatches(account).length : 0
  const collector = (id: string, name: string, inDirectory = false) => (
    <CollectorRow
      key={id}
      handle={id}
      name={name}
      wanted={wanted}
      profile={() => profile(id, name)}
      label={inDirectory ? (directory ? 'Trade' : 'Message') : following.includes(id) ? 'Following' : 'Follow'}
      onAction={() => {
        if (!inDirectory) action({ kind: 'follow', id }, () => {})
        else if (directory) go({ kind: 'proposal', id, title: 'Propose a trade' })
        else chat(id, name)
      }}
    />
  )
  const conversations = threads(account)
  const unread = conversations.filter(t => unreadChat(account, t)).length
  const feed = tab === 'Following' ? feedOf(following) : tab === 'Discover' ? activeNow() : []
  return (
    <>
      {!directory && <Pills labels={['Discover', 'Messages', 'People']} value={tab} choose={pick} />}
      {['Discover', 'Following', 'Followers'].includes(tab) && (
        <View style={row}>
          {[
            { label: 'Following', value: following.length },
            { label: 'Followers', value: followers.length }
          ].map(({ label, value }) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityState={{ selected: tab === label }}
              accessibilityLabel={value + ' ' + label}
              onPress={() => pick(tab === label ? 'Discover' : label)}
              style={({ pressed }) => [
                row,
                {
                  flex: 1,
                  borderRadius: 16,
                  backgroundColor: tab === label ? c.accent : c.surface,
                  paddingHorizontal: 14,
                  minHeight: 44,
                  gap: 6,
                  opacity: pressed ? 0.65 : 1
                }
              ]}
            >
              <T size={17} weight="heavy">
                {value}
              </T>
              <T size={13} color={tab === label ? c.green : c.muted}>
                {label}
              </T>
            </Pressable>
          ))}
        </View>
      )}
      {(tab === 'Discover' || tab === 'Messages') && (
        <View style={{ gap: 6 }}>
          <ConversationsTitle
            count={conversations.length}
            unread={unread}
            start={() => {
              edit('')
              pick('People')
            }}
          />
          {conversations.map(t => (
            <ConversationRow
              key={t.handle}
              thread={t}
              unread={unreadChat(account, t)}
              open={() => chat(t.handle, t.name)}
            />
          ))}
          {!conversations.length && <T color={c.muted}>Choose a collector to start a conversation.</T>}
        </View>
      )}
      {tab === 'People' && (
        <>
          <Field label="Find a collector" value={query} onChange={edit} search />
          {!people.length && <T>No matching collectors.</T>}
          <View style={{ gap: 6 }}>{people.map(p => collector(p.handle, p.name, true))}</View>
        </>
      )}
      {(tab === 'Following' || tab === 'Followers') && (
        <View style={{ gap: 6 }}>
          {!(tab === 'Following' ? following : followers).length && <T color={c.muted}>No collectors here yet.</T>}
          {(tab === 'Following' ? following : followers).map(id => collector(id, personaFor(id)?.name ?? id))}
        </View>
      )}
      {tab === 'Discover' && (
        <>
          <Row
            icon={Target}
            title="Your want list"
            detail={priceCount ? priceCount + ' under your ceiling right now' : 'Set a ceiling to watch for listings'}
            onPress={() => go({ kind: 'wants', title: 'Wants' })}
          />
          <T weight="heavy" size={19}>
            Swaps on the table
          </T>
          {!matches.length && <T color={c.muted}>Add missing cards to Wants to find more matches.</T>}
          {matches.slice(0, 4).map(m => (
            <Row
              key={m.handle}
              title={m.name}
              detail={'They want ' + m.theyWant.length + ' · You want ' + m.youWant.length}
              art={avatar(m.handle)}
              onPress={() => go({ kind: 'proposal', id: m.handle, title: 'Propose a trade' })}
            />
          ))}
          {!!collectors.length && (
            <View style={{ gap: 6 }}>
              <T size={18} weight="heavy">
                Collectors to follow
              </T>
              {collectors.slice(0, 3).map(p => collector(p.handle, p.name))}
            </View>
          )}
        </>
      )}
      {(tab === 'Discover' || tab === 'Following') && (
        <>
          <T weight="heavy" size={21}>
            Lately
          </T>
          {feed.slice(0, 20).map(m => (
            <View key={m.id} style={{ gap: 9, backgroundColor: c.surface, borderRadius: 22, padding: 12 }}>
              <Row
                art={avatar(m.handle)}
                title={m.name}
                detail={addressOf(m.handle) + ' · ' + m.ago + 'h ago'}
                onPress={() => profile(m.handle, m.name)}
              />
              <T>
                {m.kind} {m.item?.name ?? m.collection?.name} {m.price ? bsv(m.price) : ''}
              </T>
              {m.item && (
                <Pressable onPress={() => show(cardById(m.item!.id)!)}>
                  <Art card={cardById(m.item.id)} style={{ width: '100%', aspectRatio: 1.55 }} />
                </Pressable>
              )}
            </View>
          ))}
        </>
      )}
    </>
  )
}
export function Showcase({ account, active, go, action, show, handle }: Tools & { handle?: string }) {
  const self = !handle,
    person = handle ? personaFor(handle) : account
  const [tab, pick] = usePageState('profile', 'Showcase')
  if (!person) return <T>Collector unavailable</T>
  const cards = self ? active.cards : items(person.owns)
  const highlights = [...cards].sort((a, b) => askingPrice(getCollectible(b.id)!) - askingPrice(getCollectible(a.id)!))
  const featured = self ? items(account.highlights).filter(c => cards.some(i => i.id === c.id)) : []
  const wall = featured.length ? featured : highlights.slice(0, 9),
    grail = wall[0]
  const wants = items(self ? account.wants : wantsOf(handle!))
  const id = handle ?? account.handle.split('@')[0]
  return (
    <>
      <View
        style={{ height: 228, borderRadius: 25, overflow: 'hidden', padding: 16, justifyContent: 'flex-end', gap: 6 }}
      >
        <Art card={grail} full style={StyleSheet.absoluteFill} />
        <Gradient stops={['#00000000', '#000000d8']} />
        <View style={row}>
          <Art
            card={self ? cardById(account.avatar ?? '') : avatar(id)}
            radius={32}
            style={{ height: 56, width: 56 }}
          />
          <View>
            <T size={24} weight="heavy" color="#fff">
              {person.name}
            </T>
            <T color="#ddd">{self ? person.handle : addressOf(id)}</T>
          </View>
        </View>
      </View>
      <T>{person.blurb || 'Collector'}</T>
      <T>
        {cards.length} collectibles · {wants.length} wanted · {followersOf(id).length} followers
      </T>
      {self ? (
        <View style={[row, { flexWrap: 'wrap' }]}>
          <Button label="Edit highlights" small onPress={() => pick('Edit')} />
          <Button
            label="Share"
            small
            icon={Share2}
            onPress={() => go({ kind: 'sheet', title: person.name, cards: wall })}
          />
        </View>
      ) : (
        <View style={[row, { flexWrap: 'wrap' }]}>
          <Button
            small
            primary
            label={account.following.includes(id) ? 'Unfollow' : 'Follow'}
            onPress={() => action({ kind: 'follow', id }, () => {})}
          />
          <Button
            small
            label="Chat"
            icon={MessageCircle}
            onPress={() => go({ kind: 'chat', id, title: person.name })}
          />
          <Button
            small
            label="Trade"
            icon={Repeat2}
            onPress={() => go({ kind: 'proposal', id, title: 'Propose a trade' })}
          />
        </View>
      )}
      <Pills labels={['Showcase', 'Collection', 'Wants', ...(self ? ['Edit'] : [])]} value={tab} choose={pick} />
      {tab === 'Edit' ? (
        <>
          <T>Choose up to nine cards. The first is your grail.</T>
          <Gallery
            cards={cards}
            open={i => action({ kind: 'highlight', id: i.id }, () => {})}
            caption={i =>
              account.highlights.includes(i.id) ? '✓ Highlight ' + (account.highlights.indexOf(i.id) + 1) : 'Add'
            }
          />
        </>
      ) : (
        <Gallery cards={tab === 'Showcase' ? wall : tab === 'Wants' ? wants : cards} open={show} />
      )}
      {self &&
        tab === 'Showcase' &&
        Object.entries(account.folders)
          .filter(([name]) => account.forTrade.includes(name))
          .map(([name, ids]) => (
            <View key={name} style={{ gap: 10 }}>
              <Small>{name} · For trade</Small>
              <Gallery cards={items(ids).filter(i => cards.some(a => a.id === i.id))} open={show} />
            </View>
          ))}
    </>
  )
}
export function Profile({ active, account, action, back }: Tools) {
  const [about, edit] = useState(account.blurb),
    c = useColors()
  return (
    <>
      <Art
        card={cardById(account.avatar ?? '') ?? active.cards[0]}
        radius={72}
        style={{ width: 124, height: 124, alignSelf: 'center' }}
      />
      <T weight="heavy" size={23}>
        {account.name}
      </T>
      <T color={c.muted}>{account.handle}</T>
      <Field label="About you" value={about} onChange={edit} />
      <Button primary label="Save profile" onPress={() => action({ kind: 'profile', id: about }, back)} />
      <Small>Choose a deck picture</Small>
      <Gallery
        cards={active.cards}
        open={card => action({ kind: 'avatar', id: card.id }, () => {})}
        caption={i => (i.id === account.avatar ? '✓ Current picture' : i.set)}
      />
    </>
  )
}

export function Chat({
  account,
  active,
  action,
  confirm,
  go,
  show,
  handle,
  markSeen
}: Tools & { handle: string; markSeen: (id: string) => void }) {
  const c = useColors(),
    person = personaFor(handle)
  const [text, edit] = useState(''),
    [picked, pick] = useState(''),
    [selected, select] = useState('')
  const pool = items(person?.owns ?? []).filter(i => !account.owns.includes(i.id) && !account.packs.includes(i.id))
  const mine = active.cards.find(c => c.id === picked)?.id ?? active.cards[0]?.id
  const other = pool.find(c => c.id === selected)?.id ?? pool[0]?.id
  const thread = threads(account).find(t => t.handle === handle)
  const unreadId = thread && unreadChat(account, thread) ? preview(thread)?.id : undefined
  React.useEffect(() => {
    if (unreadId) markSeen(unreadId)
  }, [unreadId, markSeen])
  if (!person) return <T>Collector unavailable</T>
  const history = thread?.messages ?? []
  const command = parseCommand(text),
    verb = command?.verb,
    who = whoisOf(handle, person.name)
  const amount = parseAmount(command?.rest ?? '', 8) ?? 0
  const draft: ChatMessage['deal'] =
    verb === 'pay' || verb === 'ask'
      ? { kind: verb === 'pay' ? 'paid' : 'ask', bsv: amount }
      : verb === 'sell' || verb === 'bid'
        ? { kind: verb === 'sell' ? 'sale' : 'bid', collectibleId: verb === 'sell' ? mine : other, bsv: amount }
        : undefined
  const issue = draft && amount > 0 ? dealProblem(account, transferFor(draft, true)) : undefined
  const priced = verb && ['pay', 'ask', 'sell', 'bid'].includes(verb)
  const needMine = verb && ['sell', 'gift', 'swap', 'show'].includes(verb)
  const needOther = verb === 'bid' || verb === 'swap'
  function send() {
    if (!person || !text.trim()) return
    const m: ChatMessage = { id: 'local-' + Date.now(), from: 'me', at: new Date().toISOString() }
    if (!command) m.text = text
    else
      switch (verb) {
        case 'show':
          m.collectibleId = mine
          break
        case 'pay':
        case 'ask':
        case 'bid':
        case 'sell':
          m.deal = draft
          break
        case 'gift':
          m.deal = { kind: 'gift', collectibleId: mine }
          break
        case 'swap':
          m.deal = { kind: 'swap', mine: [mine], theirs: [other!], collectibleId: mine }
          break
        default:
          return
      }
    const a = { kind: 'message' as const, id: handle, name: person.name, message: m }
    const done = () => {
      edit('')
      if (verb === 'gift') pick(active.cards.find(i => i.id !== mine)?.id ?? '')
    }
    if (m.deal) confirm(a, dealDescription(m.deal, true, true) + ' · ' + person.name + '?', done)
    else action(a, done)
  }
  return (
    <>
      <Row
        art={avatar(handle)}
        title={addressOf(handle)}
        detail="Demo chat · Only on this device"
        onPress={() => go({ kind: 'person', id: handle, title: person.name })}
      />
      <Field label="Message or /command" value={text} onChange={edit} />
      <Pills labels={COMMANDS.map(v => '/' + v.verb)} value={verb ? '/' + verb : ''} choose={v => edit(v + ' ')} />
      {command && !command.known && <T>Unknown command. Try /help.</T>}
      {verb === 'whois' && (
        <>
          <T>
            {who.qualified} · {who.certificate}
          </T>
          <T selectable>{who.identityKey}</T>
          <Small>Simulated identity</Small>
        </>
      )}
      {verb === 'help' &&
        COMMANDS.map(v => (
          <Row title={v.usage} key={v.verb} detail={v.summary} onPress={() => edit('/' + v.verb + ' ')} />
        ))}
      {needMine && <Choice cards={active.cards} value={mine} choose={pick} label="Your card" />}
      {needOther && <Choice cards={pool} value={other ?? ''} choose={select} label="Their card" />}
      {needOther && !other && <T color={c.muted}>No different card is available.</T>}
      {priced && <T color={c.muted}>{issue ?? 'Enter an amount in BSV after /' + verb + ' (up to 8 decimals).'}</T>}
      <Button
        primary
        label="Send message"
        disabled={
          !text.trim() ||
          !!(command && (!command.known || verb === 'help' || verb === 'whois')) ||
          !!issue ||
          !!(priced && !(amount > 0)) ||
          !!(needMine && !mine) ||
          (needOther && !other)
        }
        onPress={send}
      />
      {[...history].reverse().map(m => {
        const me = m.from === 'me',
          d = m.deal,
          id = m.collectibleId ?? d?.collectibleId,
          item = id ? cardById(id) : undefined,
          status = account.decisions[m.id],
          unavailable =
            d && !me && !status && isOpenKind(d.kind) ? dealProblem(account, transferFor(d, false)) : undefined
        return (
          <View
            key={m.id}
            style={{
              alignSelf: me ? 'flex-end' : 'flex-start',
              width: '88%',
              padding: 13,
              gap: 9,
              borderRadius: 18,
              backgroundColor: me ? c.accent : c.raised
            }}
          >
            <Small>
              {me ? 'You' : person.name} · {m.at.slice(0, 10)}
            </Small>
            {!!m.text && <T>{m.text}</T>}
            {d ? <T>{dealDescription(d, me)}</T> : !m.text && <T>{previewText(m)}</T>}
            {!!unavailable && <T color={c.muted}>{unavailable}</T>}
            {item && (
              <Pressable onPress={() => show(item)}>
                <Art card={item} style={{ width: 116, height: 116 }} />
              </Pressable>
            )}
            {d &&
              isOpenKind(d.kind) &&
              (status ? (
                <T color={status === 'accepted' ? c.green : c.muted}>{status}</T>
              ) : (
                <View style={row}>
                  {!me && (
                    <Button
                      small
                      primary
                      label="Accept"
                      disabled={!!unavailable}
                      onPress={() =>
                        confirm(
                          { kind: 'decision', thread: handle, id: m.id, choice: 'accepted' },
                          'Accept · ' + dealDescription(d, false) + '?',
                          () => {}
                        )
                      }
                    />
                  )}
                  <Button
                    small
                    label={me ? 'Withdraw' : 'Decline'}
                    onPress={() =>
                      action(
                        { kind: 'decision', thread: handle, id: m.id, choice: me ? 'withdrawn' : 'declined' },
                        () => {}
                      )
                    }
                  />
                </View>
              ))}
          </View>
        )
      })}
    </>
  )
}

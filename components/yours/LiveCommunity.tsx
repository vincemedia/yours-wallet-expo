import { openPayForRequest } from '@bsv/expo-wallet-toolbox/ui/screens/PaymentRequestsScreen'
import React, { useCallback, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { router, useFocusEffect } from 'expo-router'
import {
  ArrowDownLeft,
  CircleDollarSign,
  Mail,
  Plus,
  Users
} from 'lucide-react-native'
import { useContactsStore } from '@bsv/expo-wallet-toolbox/ui/hooks/useContactsStore'
import { useWallet } from '@bsv/expo-wallet-toolbox/core/context/WalletContext'
import type { ContactRow } from '@bsv/expo-wallet-toolbox/core/contacts/contactsStore'
import { usePaymentRequests, useNow } from '@bsv/expo-wallet-toolbox/ui/hooks/usePaymentRequests'
import { useMessages } from '@/components/wallet/messages/messagesStore'
import { chatTitle, usePersonNames } from '@/components/wallet/messages/names'
import { MessagesScreen } from '@/components/wallet/messages/MessagesScreen'
import { EmptyState } from '@/components/art/EmptyState'
import { ContactsArt } from '@/components/art/ContactsArt'
import { NoMatchArt } from '@/components/art/NoMatchArt'
import { RequestsArt } from '@/components/art/RequestsArt'
import { Field, Pills } from './Browse'
import { usePageState } from './PageState'
import { Button, Row, Small, T } from './UI'

function People() {
  const store = useContactsStore()
  const { walletUserId } = useWallet()
  const [query, search] = usePageState('contactQuery', '')
  const [items, show] = useState<ContactRow[] | null>()
  useFocusEffect(
    useCallback(() => {
      if (!store || walletUserId == null) return
      let current = true
      const delay = setTimeout(() => {
        void Promise.all([store.searchContacts(walletUserId, query), store.searchAddressContacts(walletUserId, query)])
          .then(([people, addresses]) => {
            if (current) show([...people, ...addresses])
          })
          .catch(() => {
            if (current) show(null)
          })
      }, 140)
      return () => {
        current = false
        clearTimeout(delay)
      }
    }, [store, walletUserId, query])
  )
  return (
    <>
      <Field search label="Find a contact" value={query} onChange={search} />
      <Button label="Add contact" icon={Plus} onPress={() => router.push('/contact/add')} />
      {items === undefined ? (
        <T>Loading contacts…</T>
      ) : items === null ? (
        <T>Could not load contacts.</T>
      ) : (
        !items.length && (
          <EmptyState
            compact
            art={query ? <NoMatchArt scale={0.7} /> : <ContactsArt scale={0.7} />}
            title={query ? 'No matching contacts' : 'No contacts yet'}
            body={
              query ? 'Try another name or clear the search.' : 'Save a person or payment address to find them here.'
            }
          />
        )
      )}
      {items?.slice(0, 15).map(person => (
        <Row
          key={person.contactId}
          title={person.name || person.cachedHandle || 'Contact'}
          icon={person.kind === 'address' ? CircleDollarSign : Users}
          detail={
            (person.kind === 'address' ? 'Address' : 'Wallet ID') +
            ' · ' +
            person.identityKey.slice(0, 8) +
            '…' +
            person.identityKey.slice(-8)
          }
          onPress={() =>
            router.push({
              pathname: '/contact',
              params: person.kind === 'address' ? { address: person.identityKey } : { identityKey: person.identityKey }
            })
          }
        />
      ))}
      <Row
        title="All contacts"
        detail="Manage contacts and import or export your list"
        icon={Users}
        onPress={() => router.push('/wallet/contacts')}
      />
    </>
  )
}

function Requests({ hidden }: { hidden: boolean }) {
  const { snapshot } = useMessages()
  const { requests, ready, loaded, available, error, refresh, refreshing } = usePaymentRequests()
  const now = useNow()
  const name = usePersonNames()
  const pending = requests.filter(r => r.expiresAt > now)
  return (
    <>
      <Small>Payment requests</Small>
      {error || !available ? (
        <>
          <EmptyState
            compact
            art={<RequestsArt disconnected scale={0.7} />}
            title={available ? 'Couldn’t refresh requests' : 'Requests aren’t connected'}
            body={
              available
                ? 'Check your connection and try again. If the payer is here, you can receive a nearby payment.'
                : 'This wallet has no payment inbox. You can still receive BSV from someone nearby.'
            }
          />
          {available && (
            <Button label={refreshing ? 'Checking…' : 'Retry'} disabled={refreshing} onPress={() => void refresh()} />
          )}
        </>
      ) : !ready || !loaded ? (
        <T>Checking requests…</T>
      ) : (
        !pending.length && (
          <EmptyState
            compact
            art={<RequestsArt scale={0.7} />}
            title="No pending requests"
            body="Incoming requests will appear here for review."
          />
        )
      )}
      {pending.slice(0, 5).map(r => (
        <Row
          key={r.messageId}
          title={name(r.sender)}
          detail={r.description || 'Review payment request'}
          icon={ArrowDownLeft}
          amount={hidden ? '••••' : r.amount.toLocaleString() + ' sats'}
          onPress={() => (r.expiresAt > Date.now() ? openPayForRequest(r) : void refresh())}
        />
      ))}
      {available && (!error || pending.length > 0) && (
        <Row
          icon={CircleDollarSign}
          title="All payment requests"
          detail="Review before paying or declining"
          onPress={() => router.push('/payment-requests')}
        />
      )}
      {available && !error ? (
        <Button
          label="Request payment"
          primary
          disabled={!ready || !loaded}
          onPress={() => router.push('/payment-request-new')}
        />
      ) : (
        <Button label="Receive nearby" primary onPress={() => router.push('/pay?cell=get-nearby')} />
      )}
      <Small>Conversation invites</Small>
      {snapshot.status === 'ready' && !snapshot.requests.length && <T>No conversation invites waiting.</T>}
      {snapshot.requests.map(chat => (
        <Row
          key={chat.id}
          icon={Mail}
          title={chatTitle(chat, name, 'Invitation')}
          detail="Review invitation"
          onPress={() => router.push({ pathname: '/messages/[chat]', params: { chat: chat.id } })}
        />
      ))}
    </>
  )
}

export function LiveCommunity({ hidden }: { hidden: boolean }) {
  const [tab, select] = usePageState('community', 'Messages')
  return (
    <>
      <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
        <Pills labels={['Messages', 'People', 'Requests']} value={tab} choose={select} />
      </View>
      {tab === 'Messages' ? (
        <MessagesScreen embedded />
      ) : (
        <ScrollView
          key={tab}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 18, gap: 13 }}
        >
          {tab === 'People' ? <People /> : <Requests hidden={hidden} />}
        </ScrollView>
      )}
    </>
  )
}

import { usePageState } from './PageState'
import React, { useState } from 'react'
import { Alert } from 'react-native'
import { Field, Gallery, Pills } from './Browse'
import { SharePrint } from './CollectionTools'
import { Button, Small, T } from './UI'
import { matches, type Card } from './model'

type Props = {
  name: string
  cards: Card[]
  folders: Record<string, string[]>
  save: (folders: Record<string, string[]>, renamed?: string) => void
  close: () => void
  trading?: boolean
  toggle?: () => void
  show: (card: Card) => void
}
export function FolderView({ name, cards, folders, save, close, trading, toggle, show }: Props) {
  const [tab, pick] = usePageState('folderTab', 'Cards'),
    [query, edit] = usePageState('folderSearch', ''),
    [next, rename] = useState(name)
  const ids = folders[name] ?? [],
    owned = cards.filter(c => ids.includes(c.id)),
    newName = next.trim()
  const without = { ...folders }
  delete without[name]
  return (
    <>
      <Pills labels={['Cards', 'Organize', 'Settings', ...(toggle ? ['Share'] : [])]} value={tab} choose={pick} />
      <Small>
        {owned.length === 1 ? '1 card' : owned.length + ' cards'} · {name}
      </Small>
      {tab === 'Cards' &&
        (owned.length ? (
          <Gallery cards={owned} open={show} />
        ) : (
          <Button primary label="Choose cards" onPress={() => pick('Organize')} />
        ))}
      {tab === 'Organize' && (
        <>
          <Field search value={query} onChange={edit} label="Find cards in this deck" />
          <T>Tap a card to add or remove it.</T>
          <Gallery
            list
            cards={cards.filter(c => matches(c, query))}
            caption={card => (ids.includes(card.id) ? '✓ In folder' : 'Add to folder')}
            open={card =>
              save({ ...folders, [name]: ids.includes(card.id) ? ids.filter(i => i !== card.id) : [...ids, card.id] })
            }
          />
        </>
      )}
      {tab === 'Share' &&
        !!toggle &&
        (owned.length ? <SharePrint title={name} cards={owned} /> : <T>Add cards before sharing.</T>)}
      {tab === 'Settings' && (
        <>
          {toggle && (
            <Button label={trading ? 'Remove from trade showcase' : 'Show as available for trade'} onPress={toggle} />
          )}
          <Field label="Folder name" value={next} onChange={rename} />
          <Button
            label="Rename folder"
            disabled={!newName || newName.length > 50 || Object.hasOwn(folders, newName)}
            onPress={() => {
              save({ ...without, [newName]: ids }, newName)
              close()
            }}
          />
          <Button
            label="Delete folder"
            onPress={() =>
              Alert.alert('Delete ' + name + '?', 'Your cards will stay in this deck.', [
                { text: 'Cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: () => {
                    save(without)
                    close()
                  }
                }
              ])
            }
          />
        </>
      )}
    </>
  )
}

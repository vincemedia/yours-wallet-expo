import React, { useState } from 'react'
import { View } from 'react-native'
import { Art, Button, Gradient, Small, T, row } from './UI'
import { Bamboo } from './Bamboo'
import { Pills } from './Browse'
import { catalogue } from './demo'
import type { Tools } from './CollectionTools'

const slides = [
  [
    'Your shelf',
    'A wallet that knows what a collectible is',
    'Flip through an album, turn a deck box or draw a card to inspect it.',
    'counterfeit-rares'
  ],
  [
    'Finishing a set',
    'A set is a thing to finish',
    'Open a set to see your missing cards and the cost of filling the gaps.',
    'counterfeit-rares'
  ],
  [
    'Rarity',
    'Rarity you can actually read',
    'Check how many cards share a trait before making an offer.',
    'pixel-foxes'
  ],
  [
    'The market',
    'Buy, sell, swap',
    'Try a trade or a blind swap. All demo offers and payments use sample funds.',
    'counterfeit-rares'
  ],
  [
    'Your keys',
    'Your keys, your collectibles',
    'Back up each independent wallet separately. Exiting this demo discards all sample changes.',
    'pixel-foxes'
  ]
]
export function Tour({ finish }: { finish: () => void }) {
  const [step, set] = useState(0)
  const [tag, title, text, slug] = slides[step]
  const cards = catalogue.filter(c => c.group === slug).slice(step * 3, step * 3 + 3)
  return (
    <>
      <Small>
        {step + 1} / {slides.length} · {tag}
      </Small>
      <View style={{ height: 210, alignItems: 'center', justifyContent: 'center' }}>
        {cards.map((card, i) => (
          <Art
            key={card.id}
            card={card}
            full
            radius={12}
            style={{
              width: 132,
              height: 168,
              position: 'absolute',
              transform: [{ translateX: (i - 1) * 63 }, { rotate: (i - 1) * 12 + 'deg' }],
              zIndex: i === 1 ? 2 : 1
            }}
          />
        ))}
      </View>
      <T size={27} weight="heavy">
        {title}
      </T>
      <T>{text}</T>
      <View style={row}>
        {step > 0 && <Button label="Previous" onPress={() => set(step - 1)} />}
        <Button
          primary
          style={{ flex: 1 }}
          label={step === slides.length - 1 ? 'Explore Catalog' : 'Next'}
          onPress={() => (step === slides.length - 1 ? finish() : set(step + 1))}
        />
      </View>
    </>
  )
}

export function Bench({ account, action, go }: Tools) {
  return (
    <>
      <T>These controls only change the current demo session.</T>
      <Small>Sample balance</Small>
      <T size={28} weight="heavy">
        {account.coins.find(c => c.id === 'bsv')?.balance} BSV
      </T>
      <View style={row}>
        {[-10, 10].map(n => (
          <Button
            key={n}
            style={{ flex: 1 }}
            label={(n > 0 ? '+' : '') + n + ' BSV'}
            onPress={() => action({ kind: 'adjust', id: String(n) }, () => {})}
          />
        ))}
      </View>
      <Button label="Run the intro" onPress={() => go({ kind: 'tour', title: 'Welcome' })} />
      <Button label="Backup card templates" onPress={() => go({ kind: 'templates', title: 'Backup card templates' })} />
    </>
  )
}

export function Templates() {
  const [kind, pick] = useState('Trading card'),
    [type, choose] = useState('Phrase')
  return (
    <>
      <Pills labels={['Trading card', 'Foil parallel']} value={kind} choose={pick} />
      <Pills labels={['Phrase', 'Slice 1', 'Slice 2', 'Slice 3']} value={type} choose={choose} />
      <View style={{ borderRadius: 24, overflow: 'hidden', padding: 22, gap: 16 }}>
        <Gradient stops={kind === 'Trading card' ? ['#134336', '#10151d'] : ['#422464', '#0d5152', '#922663']} />
        <Bamboo height={40} wordmark />
        <T size={23} color="white" weight="heavy">
          SAMPLE · {type}
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {Array.from({ length: 12 }, (_, i) => (
            <T color="white" style={{ width: '45%' }} key={i}>
              {i + 1} ________
            </T>
          ))}
        </View>
        <T color="white">Display only · No recovery data</T>
      </View>
      <T>
        Live backups are available after setup. Never share a filled recovery card or enter recovery words in the demo.
      </T>
    </>
  )
}

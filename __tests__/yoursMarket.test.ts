import { completion, editionKey, marketUrl, parseMarket } from '@/components/yours/market'
const id = 'a'.repeat(64) + '_0'
const row = {
  outpoint: id,
  origin: { outpoint: id, data: { map: { name: 'Example' }, insc: { file: { type: 'image/png' } } } },
  data: { list: { price: 75000, sale: null } },
  spend: ''
}
it('separates current ask prices from completed sales and skips malformed records', () => {
  const sold = { ...row, spend: 'spent', data: { list: { price: 55000, sale: true } } }
  const results = parseMarket([
    null,
    row,
    row,
    sold,
    { ...row, spend: 'spent' },
    { ...row, data: { list: { price: -1 } } },
    { ...row, outpoint: 'invalid' }
  ])
  expect(results).toHaveLength(1)
  expect(results[0].market).toMatchObject({
    sats: 75000,
    sale: false,
    picture: 'https://ordinals.gorillapool.io/content/' + id
  })
  expect(parseMarket([row, sold], true)[0].market?.sats).toBe(55000)
  expect(
    parseMarket([{ ...row, origin: { outpoint: id, data: { insc: { file: { type: 'text/html' } } } } }])[0].market
      ?.picture
  ).toBeUndefined()
})

it('matches missing editions by collection outpoint and excludes duplicate asks, sales and owned cards', () => {
  const make = (edition: number, sats: number, collection = id, sale = false) =>
    parseMarket(
      [
        {
          ...row,
          origin: {
            ...row.origin,
            data: {
              map: { subTypeData: { mintNumber: String(edition), collectionId: collection, rarityLabel: 'Gold' } }
            }
          },
          data: { list: { price: sats, sale } }
        }
      ],
      sale
    )[0]
  const card = make(1, 1)
  expect(editionKey(card)).toBe(id + ':1')
  expect(card.rarity).toBe('Gold')
  const plan = completion(
    [card, card],
    [card, make(2, 9), make(2, 6), make(3, 2, 'b'.repeat(64) + '_0'), make(3, 1, id, true), make(9, 1)],
    id,
    4
  )
  expect(plan).toMatchObject({ cost: 6, missing: 3, duplicates: new Set([1]) })
  expect(plan.cards).toHaveLength(1)
})
it('builds scoped, encoded searches and rejects arbitrary collection strings', () => {
  const url = new URL(
    marketUrl({ collection: id, sales: true, text: 'fox&limit=1', offset: 30, sort: 'Lowest', ceiling: 3000 })
  )
  expect(JSON.parse(Buffer.from(url.searchParams.get('q')!, 'base64').toString())).toEqual({
    map: { subTypeData: { collectionId: id } }
  })
  expect(url.searchParams.getAll('limit')).toEqual(['30'])
  expect(url.searchParams.get('offset')).toBe('30')
  expect(() => marketUrl({ collection: '../' })).toThrow()
})

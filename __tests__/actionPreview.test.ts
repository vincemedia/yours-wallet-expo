import { P2PKH, Script, Utils } from '@bsv/sdk'
import { ActionPreviews, previewAction } from '@bsv/expo-wallet-toolbox/core/services/actionPreview'
import { burnScript } from '@bsv/expo-wallet-toolbox/core/collectibles/ordinals'

const hash = '11'.repeat(20)
const pay = `76a914${hash}88ac`
// a 1Sat inscription: OP_FALSE OP_IF "ord" OP_1 <type> OP_0 <content> OP_ENDIF, then P2PKH
const push = (text: string) => {
  const bytes = Utils.toArray(text, 'utf8')
  return Utils.toHex([bytes.length, ...bytes])
}
const ordinal = `0063${push('ord')}51${push('text/plain')}00${push('hello')}68${pay}`

describe('previewAction', () => {
  it('reads a payment to an address', () => {
    const p = previewAction({ outputs: [{ lockingScript: pay, satoshis: 500 }] })
    expect(p.kind).toBe('payment')
    expect(p.recipients).toEqual([{ hash, address: Utils.toBase58Check(Utils.toArray(hash, 'hex'), [0]), satoshis: 500 }])
    expect(previewAction({ outputs: [{ lockingScript: pay, satoshis: 1 }] }, false).recipients[0].address[0]).toMatch(/[mn]/)
  })

  it('a collectible kept in a basket is received; without a basket it is sent', () => {
    const bought = previewAction({ outputs: [{ lockingScript: ordinal, satoshis: 1, basket: 'ordinals' }, { lockingScript: pay, satoshis: 9000 }] })
    expect(bought.kind).toBe('buy-collectible')
    expect(bought.receives).toHaveLength(1)
    expect(bought.receives[0]).toMatchObject({ format: 'ordinal', satoshis: 1, basket: 'ordinals' })
    expect(bought.recipients[0].satoshis).toBe(9000)

    const sent = previewAction({ outputs: [{ lockingScript: ordinal, satoshis: 1 }] })
    expect(sent.kind).toBe('send-collectible')
    expect(sent.sends).toHaveLength(1)
    expect(sent.recipients).toHaveLength(0)
  })

  it('a burn pays the genesis address; data outputs are counted; change in a basket is not a payment', () => {
    expect(previewAction({ outputs: [{ lockingScript: burnScript(), satoshis: 1 }, { lockingScript: ordinal, satoshis: 1 }] }).kind).toBe('burn-collectible')
    const data = previewAction({ outputs: [{ lockingScript: new Script().writeOpCode(0).writeOpCode(0x6a).toHex(), satoshis: 0 }, { lockingScript: pay, satoshis: 10, basket: 'default' }] })
    expect(data).toMatchObject({ kind: 'publish', dataOutputs: 1, recipients: [] })
  })

  it('says nothing about what it cannot read', () => {
    expect(previewAction({ outputs: [{ lockingScript: '51', satoshis: 5 }, {}] })).toMatchObject({ kind: 'other', unknownOutputs: 2 })
    expect(previewAction({}).kind).toBe('other')
    expect(previewAction({ inputs: [{ outpoint: 'x' }], inputBEEF: [1, 2, 3] }).spends).toEqual([])
  })

  it('keeps the latest request per app', () => {
    const previews = new ActionPreviews()
    previews.note('Example.com', { outputs: [{ lockingScript: new P2PKH().lock(Utils.toArray(hash, 'hex')).toHex(), satoshis: 7 }] })
    expect(previews.for(' example.com ')?.recipients[0].satoshis).toBe(7)
    expect(previews.for('other.com')).toBeUndefined()
    expect(previews.for(undefined)).toBeUndefined()
  })
})

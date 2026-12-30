import React from 'react'
import { fireEvent, render } from '@testing-library/react-native'
import { RecipientInput, RecipientKey } from '../components/yours/RecipientKey'

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))

const key = '0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798'

it('previews both ends on one line and keeps the original value for editing', () => {
  const change = jest.fn()
  const screen = render(<RecipientInput identityKey={key} value={key} testID="to" onChangeText={change} />)
  const field = screen.getByTestId('to', { includeHiddenElements: true })
  expect(screen.getByTestId('recipient-key-preview').props.accessibilityValue.text).toBe(key)
  expect(screen.getByText(key).props).toMatchObject({ numberOfLines: 1, ellipsizeMode: 'middle' })
  expect(field.props).toMatchObject({ value: key, multiline: false })
  fireEvent(field, 'focus')
  expect(screen.queryByText(key)).toBeNull()
  expect(field.props.value).toBe(key)
  fireEvent.changeText(field, key.slice(0, -1))
  expect(change).toHaveBeenCalledWith(key.slice(0, -1))
  fireEvent(field, 'blur')
  expect(screen.getByText(key)).toBeTruthy()
})

it('does not replace payment links or unrelated input with a key', () => {
  const link = 'peerpay:' + key + '?sats=100'
  const screen = render(<RecipientInput value={link} identityKey={key} testID="to" />)
  expect(screen.queryByText(key)).toBeNull()
  expect(screen.getByTestId('to').props.value).toBe(link)
  screen.rerender(<RecipientInput value="Alice" testID="to" />)
  expect(screen.getByTestId('to').props.value).toBe('Alice')
})

it('opens the complete selectable key for verification, then collapses to one line', () => {
  const screen = render(<RecipientKey identityKey={key} />)
  const toggle = screen.getByTestId('recipient-key-toggle')
  expect(screen.getByText(key).props).toMatchObject({ numberOfLines: 1, ellipsizeMode: 'middle' })
  expect(toggle.props.accessibilityLabel).toContain(key)
  fireEvent.press(toggle)
  expect(toggle.props.accessibilityState.expanded).toBe(true)
  expect(screen.getByText(key).props.selectable).toBe(true)
  expect(screen.getByText(key).props.numberOfLines).toBeUndefined()
  fireEvent.press(toggle)
  expect(toggle.props.accessibilityState.expanded).toBe(false)
  expect(screen.getByText(key).props.numberOfLines).toBe(1)
})

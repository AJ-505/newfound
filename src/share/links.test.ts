import { describe, expect, test } from 'vitest'
import {
  FOUNDING_CARD_NOTE,
  FOUNDING_PRICE_TEXT,
  WHOP_FOUNDING_URL,
  foundingUrl,
} from './links'

describe('founding checkout link', () => {
  test('uses a public https Whop link', () => {
    expect(WHOP_FOUNDING_URL).toMatch(/^https:\/\/whop\.com\//)
  })

  test('adds the signed-in person id as the d query value', () => {
    expect(foundingUrl(null)).toBe(WHOP_FOUNDING_URL)
    expect(foundingUrl('user_abc')).toBe(
      `${WHOP_FOUNDING_URL}${WHOP_FOUNDING_URL.includes('?') ? '&' : '?'}d=user_abc`,
    )
    expect(foundingUrl('user a/b')).toContain('d=user%20a%2Fb')
  })

  test('shows the agreed price and card note', () => {
    expect(FOUNDING_PRICE_TEXT).toBe(
      'USD 7, once, for 12 months (about NGN 10,000)',
    )
    expect(FOUNDING_CARD_NOTE).toBe(
      'Card declined? A dollar card such as Grey or Cleva works.',
    )
  })
})

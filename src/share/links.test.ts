import { describe, expect, test } from 'vitest'
import {
  FOUNDING_CARD_NOTE,
  FOUNDING_PRICE_TEXT,
  SITE_URL,
  WHOP_FOUNDING_URL,
  foundingUrl,
  giftPath,
  giftUrl,
  whatsappShareUrl,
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

  test('gift links point to the public gift page and keep a referrer', () => {
    expect(giftPath('abc')).toBe('/gift/to/abc')
    expect(giftPath('a b', 'fan page')).toBe('/gift/to/a%20b?ref=fan%20page')
    expect(giftUrl('abc', 'sunmisola-fans')).toBe(
      `${SITE_URL}/gift/to/abc?ref=sunmisola-fans`,
    )
    expect(whatsappShareUrl('Send a gift: https://x.test/a')).toBe(
      'https://wa.me/?text=Send%20a%20gift%3A%20https%3A%2F%2Fx.test%2Fa',
    )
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

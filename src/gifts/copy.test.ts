import { describe, expect, test } from 'vitest'
import {
  CARD,
  FORM,
  GIFT_HOME,
  GIFT_PITCH,
  PAID,
  SHARE,
  STUDIO,
  TOASTS,
  WALL,
  cardBody,
  cardKicker,
} from './copy'

const BANNED =
  /\b(tip|tips|donate|donation|help|please|support|last chance|only today|hurry|spray|abeg)\b/i

describe('gift copy', () => {
  test('card copy uses gift, has no banned words and no em dash', () => {
    const text = JSON.stringify({ CARD, TOASTS })
    expect(text).not.toMatch(BANNED)
    expect(text).not.toContain('\u2014')
    for (const moment of ['RITUAL', 'OBSESSION', 'BINGE'] as const) {
      const steps = moment === 'OBSESSION' ? [4, 8] : [3, 6]
      for (const step of steps) {
        expect(cardKicker(moment, step)).toBeTruthy()
        const body = cardBody(moment, step, 'Ada', 'First Song')
        expect(body).toContain('gift')
        const premiumBody = cardBody(moment, step, 'Ada', 'First Song', true)
        expect(premiumBody).toMatch(/^Thank you for supporting Newfound\./)
        expect(premiumBody).toContain('gift')
        expect(premiumBody).not.toMatch(BANNED)
        expect(body).not.toContain('{')
        expect(body).not.toMatch(BANNED)
      }
    }
  })

  test('obsession uses a fallback when the work has no title', () => {
    const body = cardBody('OBSESSION', 4, 'Ada', 'Ada')
    expect(body).toBe(
      'Four full plays of Ada this week. That is love. Mark the moment with a gift?',
    )
  })

  test('wall, form and paid copy match the rules', () => {
    expect(WALL.row('tip', null)).toBe('A supporter gave a gift.')
    expect(WALL.row('personal', 'Ada')).toBe('Ada sent a personal gift.')
    expect(WALL.first('Ada')).toBe('First to gift: Ada')
    expect(WALL.first(null)).toBe('First to gift: A supporter')
    expect(FORM.tipLead('Ada')).toBe('Say thank you to Ada with a gift.')
    expect(FORM.tipLead('Ada')).not.toContain('money')
    expect(PAID.words('₦1,000', 'Ada')).toBe('You gave ₦1,000 to Ada.')
    expect(PAID.words('₦1,000', 'Ada', '₦1,197.92')).toBe(
      'You gave ₦1,000 to Ada. You paid ₦1,197.92 in total, including fees.',
    )
    expect(PAID.words('₦1,000', 'Ada', '₦1,197.92', '₦400')).toBe(
      'You gave ₦1,000 to Ada. You paid ₦1,197.92 in total, including fees. ₦400 was returned to you.',
    )
  })

  test('gift link, landing and studio copy stay plain and show the share', () => {
    const text = JSON.stringify({ FORM, SHARE, GIFT_HOME, GIFT_PITCH, STUDIO })
    expect(text).not.toContain('\u2014')
    expect(text).not.toMatch(BANNED)
    expect(FORM.share('Ada')).toBe(
      "Newfound's fee is 5% of each gift. The fan also pays the payment fee. Ada keeps 100% of the gift.",
    )
    expect(FORM.giftBreakdown('$5', '$0.25', '$0.57', '$5.82')).toBe(
      'Gift $5. Newfound fee $0.25. Payment fee about $0.57. Total $5.82.',
    )
    expect(FORM.whopSubmit('$5.82')).toBe('Pay $5.82 with Whop')
    expect(FORM.whopSubmit('')).toBe('Pay with Whop')
    expect(FORM.paystackSubmit('₦1,197.92')).toBe('Pay ₦1,197.92 with Paystack')
    expect(FORM.paystackSubmit('')).toBe('Pay with Paystack')
    expect(STUDIO.legacyLead).toContain('80%')
    expect(STUDIO.mixedLead).toContain('100%')
    expect(STUDIO.summaryCommission(null)).toBe('Newfound share')
    expect(SHARE.creatorMessage('https://newfound.app/gift/to/a')).toContain(
      'https://newfound.app/gift/to/a',
    )
    expect(GIFT_HOME.creatorBody).toContain('100%')
    expect(GIFT_PITCH.lead).toContain('100%')
    expect(FORM.whopTestNote).toBe('Whop sandbox. No real money moves.')
    expect(FORM.paystackChoice(true)).toContain('test mode')
    expect(PAID.whopStarted).toContain('Whop')
    expect(PAID.whopRefunded('$5')).toBe('Whop returned $5 to you.')
  })
})

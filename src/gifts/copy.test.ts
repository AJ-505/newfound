import { describe, expect, test } from 'vitest'
import { CARD, FORM, PAID, TOASTS, WALL, cardBody, cardKicker } from './copy'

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
  })
})

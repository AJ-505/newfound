import { describe, expect, test } from 'vitest'
import { giftStatus } from './status'

const whop = (mode: 'test' | 'live') => ({
  mode,
  minCents: '100',
  maxCents: '6666',
})

describe('gift payment readiness', () => {
  test('no options falls back to the current test mode line', () => {
    expect(giftStatus(undefined)).toMatchObject({
      live: false,
      test: false,
      open: false,
      line: 'Payments are in test mode now. No real money moves.',
    })
  })

  test('Paystack test only is test mode', () => {
    expect(giftStatus({ paystack: 'test', whop: null })).toMatchObject({
      live: false,
      test: true,
      open: true,
      line: 'Payments are in test mode now. No real money moves.',
    })
  })

  test('Whop live with Paystack test names both rails', () => {
    const status = giftStatus({ paystack: 'test', whop: whop('live') })
    expect(status).toMatchObject({
      live: true,
      test: true,
      liveWhop: true,
      testPaystack: true,
    })
    expect(status.line).toBe(
      'Card gifts are live through Whop. Naira payments on Paystack are in test mode.',
    )
  })

  test('Whop live alone is open and live', () => {
    const status = giftStatus({ paystack: null, whop: whop('live') })
    expect(status).toMatchObject({ live: true, open: true })
    expect(status.line).toBe(
      'Card gifts are live through Whop. Paystack is not open yet.',
    )
  })

  test('Whop sandbox alone is test mode and closed is closed', () => {
    expect(giftStatus({ paystack: null, whop: whop('test') })).toMatchObject({
      live: false,
      test: true,
      open: true,
      liveWhop: false,
      testWhop: true,
    })
    expect(giftStatus({ paystack: null, whop: null })).toMatchObject({
      live: false,
      test: false,
      open: false,
      line: 'Gifts are not open yet.',
    })
  })

  test('both live is live', () => {
    expect(giftStatus({ paystack: 'live', whop: whop('live') })).toMatchObject({
      live: true,
      liveWhop: true,
      livePaystack: true,
      line: 'Gift payments are live through Whop and Paystack.',
    })
  })
})

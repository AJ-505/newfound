import { convexTest } from 'convex-test'
import type { TestConvex } from 'convex-test'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { api } from './_generated/api'
import schema from './schema'

const modules = import.meta.glob(['./**/*.ts', '!./**/*.test.ts'])
const SECRET = 'ws_test_only_for_this_test'
const PLAN = 'plan_test_founding'
type Tester = TestConvex<typeof schema>

async function sign(id: string, timestamp: string, body: string) {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(`${id}.${timestamp}.${body}`),
  )
  const binary = Array.from(new Uint8Array(signature), (byte) =>
    String.fromCharCode(byte),
  ).join('')
  return `v1,${btoa(binary)}`
}

async function deliver(
  t: Tester,
  payload: object,
  options: { id?: string; at?: number; secret?: string } = {},
) {
  const body = JSON.stringify(payload)
  const id = options.id ?? `msg_${Math.random().toString(36).slice(2)}`
  const at = String(Math.floor((options.at ?? Date.now()) / 1000))
  const signature = await sign(id, at, body)
  const response = await t.fetch('/whop', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'webhook-id': id,
      'webhook-timestamp': at,
      'webhook-signature': options.secret ?? signature,
    },
    body,
  })
  return response.status
}

const activated = {
  type: 'membership.activated',
  data: {
    id: 'mem_one',
    plan_id: PLAN,
    status: 'active',
    created_at: '2026-12-27T01:00:00.000Z',
    metadata: { userId: 'buyer' },
  },
}

const succeeded = {
  type: 'payment.succeeded',
  data: {
    id: 'pay_one',
    membership_id: 'mem_one',
    plan_id: PLAN,
    status: 'succeeded',
    amount: 700,
    fee: 66,
    paid_at: '2026-12-27T01:00:00.000Z',
    metadata: { userId: 'buyer' },
  },
}

const memberships = (t: Tester) =>
  t.run((ctx) => ctx.db.query('memberships').collect())
const payments = (t: Tester) =>
  t.run((ctx) => ctx.db.query('payments').collect())

async function liveMode() {
  vi.stubEnv('PAYSTACK_SECRET_KEY', 'sk_live_only_for_this_test')
  vi.stubEnv('PAYMENTS_LIVE', 'yes')
}

beforeEach(() => {
  vi.stubEnv('WHOP_WEBHOOK_SECRET', SECRET)
  vi.stubEnv('WHOP_FOUNDING_PLAN_ID', PLAN)
  vi.stubEnv('WHOP_ACCOUNT_ID', 'biz_test')
  vi.stubEnv('WHOP_API_KEY', 'api_test')
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Whop webhook', () => {
  test('an invalid or stale signature returns 401 and writes nothing', async () => {
    const t = convexTest(schema, modules)
    expect(await deliver(t, activated, { secret: 'v1,bad' })).toBe(401)
    expect(
      await deliver(t, activated, { at: Date.now() - 10 * 60 * 1000 }),
    ).toBe(401)
    expect(await memberships(t)).toHaveLength(0)
    expect(await payments(t)).toHaveLength(0)
  })

  test('membership.activated unlocks Premium for the buyer in live mode', async () => {
    await liveMode()
    const t = convexTest(schema, modules)
    expect(await deliver(t, activated)).toBe(200)
    const rows = await memberships(t)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      userId: 'buyer',
      customer: 'mem_one',
      subscription: 'mem_one',
      mode: 'live',
      status: 'active',
    })
    expect(
      await t
        .withIdentity({ subject: 'buyer' })
        .query(api.membership.premium, {}),
    ).toBe(true)
    expect(
      await t
        .withIdentity({ subject: 'other' })
        .query(api.membership.premium, {}),
    ).toBe(false)
  })

  test('live Whop Premium does not unlock in test mode', async () => {
    vi.stubEnv('PAYSTACK_SECRET_KEY', 'sk_test_only_for_this_test')
    const t = convexTest(schema, modules)
    expect(await deliver(t, activated)).toBe(200)
    expect(
      await t
        .withIdentity({ subject: 'buyer' })
        .query(api.membership.premium, {}),
    ).toBe(false)
  })

  test('payment.succeeded records one payment and a repeated webhook changes nothing', async () => {
    await liveMode()
    const t = convexTest(schema, modules)
    expect(await deliver(t, succeeded, { id: 'msg_one' })).toBe(200)
    expect(await deliver(t, succeeded, { id: 'msg_one' })).toBe(200)
    expect(await deliver(t, succeeded, { id: 'msg_two' })).toBe(200)
    const paid = await payments(t)
    expect(paid).toHaveLength(1)
    expect(paid[0]).toMatchObject({
      reference: 'pay_one',
      kind: 'membership',
      term: 'yearly',
      status: 'paid',
      mode: 'live',
      userId: 'buyer',
    })
    expect(paid[0]?.amount).toBe(1_050_000n)
    expect(paid[0]?.fee).toBe(99_000n)
    const rows = await memberships(t)
    expect(rows).toHaveLength(1)
    expect(
      await t
        .withIdentity({ subject: 'buyer' })
        .query(api.membership.premium, {}),
    ).toBe(true)
  })

  test('activated after a payment does not add a second year', async () => {
    await liveMode()
    const t = convexTest(schema, modules)
    await deliver(t, succeeded)
    await deliver(t, activated)
    const rows = await memberships(t)
    expect(rows).toHaveLength(1)
    const paidAt = Date.parse('2026-12-27T01:00:00.000Z')
    expect(rows[0]?.paidUntil).toBe(paidAt + 365 * 24 * 60 * 60 * 1000)
  })

  test('membership.updated maps status and can end Premium', async () => {
    await liveMode()
    const t = convexTest(schema, modules)
    await deliver(t, activated)
    await deliver(t, {
      type: 'membership.updated',
      data: { id: 'mem_one', plan_id: PLAN, status: 'expired' },
    })
    expect((await memberships(t))[0]?.status).toBe('ended')
    expect(
      await t
        .withIdentity({ subject: 'buyer' })
        .query(api.membership.premium, {}),
    ).toBe(false)
  })

  test('payment.failed marks the membership as failing', async () => {
    await liveMode()
    const t = convexTest(schema, modules)
    await deliver(t, activated)
    await deliver(t, {
      type: 'payment.failed',
      data: {
        id: 'pay_two',
        membership_id: 'mem_one',
        plan_id: PLAN,
        status: 'failed',
        metadata: { userId: 'buyer' },
      },
    })
    expect((await memberships(t))[0]?.status).toBe('failing')
  })

  test('an event for another plan is ignored', async () => {
    const t = convexTest(schema, modules)
    await deliver(t, {
      type: 'membership.activated',
      data: { ...activated.data, plan_id: 'plan_other' },
    })
    expect(await memberships(t)).toHaveLength(0)
    expect(await payments(t)).toHaveLength(0)
  })
})

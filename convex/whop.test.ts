import { convexTest } from 'convex-test'
import type { TestConvex } from 'convex-test'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { api, internal } from './_generated/api'
import schema from './schema'

const modules = import.meta.glob(['./**/*.ts', '!./**/*.test.ts'])
const SECRET = 'ws_test_only_for_this_test'
const PLAN = 'plan_test_founding'
const PRODUCT = 'prod_test_gifts'
const giver = { subject: 'giver', email: 'giver@example.com' }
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
  vi.stubEnv('WHOP_GIFT_PRODUCT_ID', PRODUCT)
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

async function creatorPage(t: Tester) {
  const { id } = await t
    .withIdentity({ subject: 'maker' })
    .mutation(api.studio.createCreator, {
      name: 'Test maker',
      place: 'Enugu',
      medium: 'drawings',
      genre: 'ink',
      mood: 'warm',
      about: 'Test profile only.',
      declare: true,
    })
  await t.run((ctx) =>
    ctx.db.insert('works', {
      id: 'work-one',
      creatorId: id,
      ownerId: 'maker',
      title: 'First drawing',
      kind: 'picture',
      declaredOwner: true,
      createdAt: 1,
    }),
  )
  return id
}

const giftPaid = (reference: string, amount = 582, fee = 54) => ({
  type: 'payment.succeeded',
  data: {
    id: 'pay_gift_one',
    plan_id: 'plan_inline_gift',
    status: 'succeeded',
    amount,
    fee,
    paid_at: '2026-12-27T01:00:00.000Z',
    metadata: { kind: 'gift', reference },
  },
})

const modernGiftPaid = (
  reference: string,
  extra: Record<string, unknown> = {},
) => ({
  type: 'payment.succeeded',
  data: {
    id: 'pay_modern_gift',
    account_id: 'biz_test',
    product_id: PRODUCT,
    status: 'paid',
    substatus: 'succeeded',
    currency: 'usd',
    created_at: '2026-12-27T01:00:00.000Z',
    paid_at: '2026-12-27T01:00:00.000Z',
    total: {
      amount: '5.82',
      currency: 'usd',
      decimals: 2,
      display_decimals: 2,
    },
    amount_after_fees: {
      amount: '5.28',
      currency: 'usd',
      decimals: 2,
      display_decimals: 2,
    },
    presentment_total: {
      amount: '8500.00',
      currency: 'ngn',
      decimals: 2,
      display_decimals: 2,
    },
    amount_charged: {
      amount: '8600.00',
      currency: 'ngn',
      decimals: 2,
      display_decimals: 2,
    },
    metadata: { kind: 'gift', reference },
    ...extra,
  },
})

describe('Whop gift checkout', () => {
  test('a fan gets a Whop checkout and the row records creator, amount and referrer', async () => {
    const t = convexTest(schema, modules)
    vi.stubEnv('PAYSTACK_SECRET_KEY', 'sk_test_only_for_this_test')
    const creatorId = await creatorPage(t)
    const sent: { url: string; init: RequestInit }[] = []
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      sent.push({ url, init })
      return Response.json({
        id: 'ch_gift',
        purchase_url: 'https://whop.com/checkout/ch_gift',
      })
    })
    const result = await t
      .withIdentity(giver)
      .action(api.payments.startWhopGift, {
        creatorId,
        kind: 'tip',
        amount: '5',
        referrer: 'Fan_Page',
      })
    expect(result).toEqual({ url: 'https://whop.com/checkout/ch_gift' })
    expect(sent).toHaveLength(1)
    const { url, init } = sent[0]!
    expect(url).toBe('https://api.whop.com/api/v1/checkout_configurations')
    expect(init.method).toBe('POST')
    const headers = init.headers as Record<string, string>
    expect(headers.authorization).toBe('Bearer api_test')
    expect(headers['Api-Version-Date']).toBe('2026-12-23')
    const body = JSON.parse(String(init.body))
    expect(body).toMatchObject({
      account_id: 'biz_test',
      metadata: { kind: 'gift', creatorId },
      variant: {
        product_id: PRODUCT,
        billing_type: 'one_time',
        initial_price: 5.82,
        currency: 'usd',
        title: 'Gift to Test maker',
        visibility: 'hidden',
      },
    })
    expect(body.metadata.reference).toMatch(/^whopgift-/)
    expect(body.redirect_url).toBe(
      `https://newfound-app.vercel.app/paid?reference=${encodeURIComponent(body.metadata.reference)}`,
    )
    const rows = await payments(t)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      reference: body.metadata.reference,
      kind: 'tip',
      status: 'started',
      mode: 'live',
      provider: 'whop',
      usdCents: 500n,
      amount: 750_000n,
      chargeAmount: 873_000n,
      creatorId,
      userId: 'giver',
      referrer: 'fan_page',
    })
  })

  test('sandbox URL records a test gift and bad amounts are refused', async () => {
    vi.stubEnv('WHOP_API_URL', 'https://sandbox-api.whop.com/api/v1')
    const t = convexTest(schema, modules)
    const creatorId = await creatorPage(t)
    const sent: string[] = []
    vi.stubGlobal('fetch', async (url: string) => {
      sent.push(url)
      return Response.json({ purchase_url: 'https://sandbox.whop.com/ch' })
    })
    const result = await t
      .withIdentity(giver)
      .action(api.payments.startWhopGift, {
        creatorId,
        kind: 'tip',
        amount: '2',
      })
    expect(result).toEqual({ url: 'https://sandbox.whop.com/ch' })
    expect(sent[0]).toBe(
      'https://sandbox-api.whop.com/api/v1/checkout_configurations',
    )
    expect((await payments(t))[0]).toMatchObject({
      mode: 'test',
      usdCents: 200n,
      amount: 300_000n,
      chargeAmount: 378_000n,
    })
    for (const [amount, message] of [
      ['0.5', 'at least $1'],
      ['66.67', 'at most $66.66'],
      ['free', 'Write the amount'],
    ]) {
      await expect(
        t.mutation(internal.payments.openWhopGift, {
          userId: 'giver',
          creatorId,
          kind: 'tip',
          amount: amount ?? '',
        }),
      ).rejects.toThrow(message ?? '')
    }
    await expect(
      t.mutation(internal.payments.openWhopGift, {
        userId: 'maker',
        creatorId,
        kind: 'tip',
        amount: '5',
      }),
    ).rejects.toThrow('yourself')
  })

  test('a refused Whop checkout is saved as failed', async () => {
    const t = convexTest(schema, modules)
    const creatorId = await creatorPage(t)
    vi.stubGlobal('fetch', async () =>
      Response.json({ message: 'bad product' }, { status: 400 }),
    )
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await expect(
      t.withIdentity(giver).action(api.payments.startWhopGift, {
        creatorId,
        kind: 'tip',
        amount: '5',
      }),
    ).rejects.toThrow('Whop did not open')
    expect((await payments(t))[0]?.status).toBe('failed')
  })

  test('a signed payment.succeeded settles one gift with shares and no Premium', async () => {
    const t = convexTest(schema, modules)
    const creatorId = await creatorPage(t)
    const opened = await t.mutation(internal.payments.openWhopGift, {
      userId: 'giver',
      creatorId,
      kind: 'tip',
      amount: '5',
      referrer: 'fan_page',
    })
    const paid = giftPaid(opened.reference)
    expect(await deliver(t, paid, { id: 'msg_g1' })).toBe(200)
    expect(await deliver(t, paid, { id: 'msg_g1' })).toBe(200)
    expect(await deliver(t, paid, { id: 'msg_g2' })).toBe(200)
    const rows = await payments(t)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      reference: opened.reference,
      status: 'paid',
      mode: 'live',
      provider: 'whop',
      whopPaymentId: 'pay_gift_one',
      amount: 750_000n,
      chargeAmount: 873_000n,
      fee: 81_000n,
      commission: 37_500n,
      creatorShare: 754_500n,
      referrer: 'fan_page',
    })
    expect(rows[0]?.paidAt).toBe(Date.parse('2026-12-27T01:00:00.000Z'))
    expect(await memberships(t)).toHaveLength(0)
    expect(
      await t
        .withIdentity({ subject: 'giver' })
        .query(api.membership.premium, {}),
    ).toBe(false)
    expect(await t.query(api.gifts.recent, { creatorId })).toMatchObject({
      count: 1,
    })
    const ledger = await t
      .withIdentity({ subject: 'maker' })
      .query(api.payments.earnings, {})
    expect(ledger).toMatchObject({
      test: false,
      total: '₦7,545',
      gross: '₦7,545',
      commission: '₦375',
      creatorShare: '₦7,545',
      fee: '₦810',
    })
    expect(ledger?.gifts[0]).toMatchObject({
      kind: 'tip',
      referrer: 'fan_page',
      amount: '₦7,545',
    })
  })

  test('a gift opened before the fan-fee change settles with the old share', async () => {
    const t = convexTest(schema, modules)
    const creatorId = await creatorPage(t)
    await t.run((ctx) =>
      ctx.db.insert('payments', {
        reference: 'whopgift-legacy',
        kind: 'tip',
        status: 'started',
        mode: 'live',
        provider: 'whop',
        usdCents: 500n,
        userId: 'giver',
        creatorId,
        amount: 750_000n,
        createdAt: 1,
      }),
    )
    expect(
      await deliver(t, giftPaid('whopgift-legacy', 500, 44), {
        id: 'msg_legacy',
      }),
    ).toBe(200)
    expect((await payments(t))[0]).toMatchObject({
      status: 'paid',
      fee: 66_000n,
      commission: 150_000n,
      creatorShare: 600_000n,
    })
  })

  test('wrong amount and failed payment do not create earnings', async () => {
    const t = convexTest(schema, modules)
    const creatorId = await creatorPage(t)
    const opened = await t.mutation(internal.payments.openWhopGift, {
      userId: 'giver',
      creatorId,
      kind: 'tip',
      amount: '5',
    })
    await deliver(t, giftPaid(opened.reference, 100))
    expect((await payments(t))[0]?.status).toBe('started')
    await deliver(t, {
      type: 'payment.failed',
      data: {
        id: 'pay_gift_one',
        status: 'failed',
        metadata: { kind: 'gift', reference: opened.reference },
      },
    })
    expect((await payments(t))[0]?.status).toBe('failed')
    const ledger = await t
      .withIdentity({ subject: 'maker' })
      .query(api.payments.earnings, {})
    expect(ledger?.total).toBe('₦0')
  })

  test('a payment.succeeded with Money objects settles from total and amount_after_fees', async () => {
    const t = convexTest(schema, modules)
    const creatorId = await creatorPage(t)
    const opened = await t.mutation(internal.payments.openWhopGift, {
      userId: 'giver',
      creatorId,
      kind: 'tip',
      amount: '5',
    })
    expect(
      await deliver(t, modernGiftPaid(opened.reference), { id: 'msg_modern' }),
    ).toBe(200)
    const rows = await payments(t)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      reference: opened.reference,
      status: 'paid',
      provider: 'whop',
      whopPaymentId: 'pay_modern_gift',
      amount: 750_000n,
      chargeAmount: 873_000n,
      fee: 81_000n,
      commission: 37_500n,
      creatorShare: 754_500n,
    })
    expect(rows[0]?.paidAt).toBe(Date.parse('2026-12-27T01:00:00.000Z'))
  })

  test('check again looks up the Whop payment when the webhook is late', async () => {
    const t = convexTest(schema, modules)
    const creatorId = await creatorPage(t)
    const opened = await t.mutation(internal.payments.openWhopGift, {
      userId: 'giver',
      creatorId,
      kind: 'tip',
      amount: '5',
    })
    const sent: { url: string; headers: Record<string, string> }[] = []
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      sent.push({ url, headers: init.headers as Record<string, string> })
      return Response.json(modernGiftPaid(opened.reference).data)
    })
    const result = await t.withIdentity(giver).action(api.payments.confirm, {
      reference: opened.reference,
      paymentId: 'pay_modern_gift',
    })
    expect(sent).toHaveLength(1)
    expect(sent[0]?.url).toBe(
      'https://api.whop.com/api/v1/payments/pay_modern_gift',
    )
    expect(sent[0]?.headers).toMatchObject({
      authorization: 'Bearer api_test',
      'Api-Version-Date': '2026-12-23',
    })
    expect(result).toMatchObject({
      status: 'paid',
      amount: '₦7,500',
      charged: '₦8,730',
    })
    expect((await payments(t))[0]).toMatchObject({
      status: 'paid',
      fee: 81_000n,
      commission: 37_500n,
      creatorShare: 754_500n,
    })
  })

  test('check again can find the payment by reference when the link has no payment id', async () => {
    const t = convexTest(schema, modules)
    const creatorId = await creatorPage(t)
    const opened = await t.mutation(internal.payments.openWhopGift, {
      userId: 'giver',
      creatorId,
      kind: 'tip',
      amount: '5',
    })
    const sent: string[] = []
    vi.stubGlobal('fetch', async (url: string) => {
      sent.push(url)
      return Response.json({
        data: [modernGiftPaid(opened.reference).data],
        page_info: {},
      })
    })
    const result = await t.withIdentity(giver).action(api.payments.confirm, {
      reference: opened.reference,
    })
    expect(sent[0]).toContain('https://api.whop.com/api/v1/payments?')
    expect(sent[0]).toContain('product_id=prod_test_gifts')
    expect(sent[0]).toContain('created_after=')
    expect(result).toMatchObject({ status: 'paid' })
    expect((await payments(t))[0]).toMatchObject({
      status: 'paid',
      whopPaymentId: 'pay_modern_gift',
    })
  })

  test('check again ignores a Whop payment for another reference', async () => {
    const t = convexTest(schema, modules)
    const creatorId = await creatorPage(t)
    const opened = await t.mutation(internal.payments.openWhopGift, {
      userId: 'giver',
      creatorId,
      kind: 'tip',
      amount: '5',
    })
    vi.stubGlobal('fetch', async () =>
      Response.json(modernGiftPaid('whopgift_someone_else').data),
    )
    const result = await t.withIdentity(giver).action(api.payments.confirm, {
      reference: opened.reference,
      paymentId: 'pay_modern_gift',
    })
    expect(result).toMatchObject({ status: 'started' })
    expect((await payments(t))[0]?.status).toBe('started')
  })

  test('check again marks a void Whop payment failed', async () => {
    const t = convexTest(schema, modules)
    const creatorId = await creatorPage(t)
    const opened = await t.mutation(internal.payments.openWhopGift, {
      userId: 'giver',
      creatorId,
      kind: 'tip',
      amount: '5',
    })
    vi.stubGlobal('fetch', async () =>
      Response.json(
        modernGiftPaid(opened.reference, {
          status: 'void',
          substatus: 'failed',
        }).data,
      ),
    )
    const result = await t.withIdentity(giver).action(api.payments.confirm, {
      reference: opened.reference,
      paymentId: 'pay_modern_gift',
    })
    expect(result).toMatchObject({ status: 'failed' })
    expect((await payments(t))[0]?.status).toBe('failed')
  })

  test('gift options show Whop readiness without values', async () => {
    const t = convexTest(schema, modules)
    vi.stubEnv('PAYSTACK_SECRET_KEY', 'sk_test_only_for_this_test')
    expect(await t.query(api.payments.giftOptions, {})).toEqual({
      paystack: 'test',
      whop: { mode: 'live', minCents: '100', maxCents: '6666' },
      whopSetup: {
        apiKey: true,
        accountId: true,
        productId: true,
        webhookSecret: true,
      },
    })
    vi.stubEnv('WHOP_GIFT_PRODUCT_ID', '')
    expect(await t.query(api.payments.giftOptions, {})).toMatchObject({
      whop: null,
      whopSetup: { productId: false },
    })
  })
})

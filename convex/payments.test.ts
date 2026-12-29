import { convexTest } from 'convex-test'
import type { TestConvex } from 'convex-test'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { api, internal } from './_generated/api'
import {
  legacyGiftShares,
  parseKobo,
  parseNaira,
  parseUsdCents,
  paystackGiftCharge,
  platformFeeOf,
  refundedGiftShares,
  settledGiftShares,
  showNaira,
  showUsd,
  usdPrice,
  whopGiftCharge,
} from './money'
import schema from './schema'

const modules = import.meta.glob(['./**/*.ts', '!./**/*.test.ts'])
const SECRET = 'sk_test_only_for_this_test'
const PLAN = 'PLN_test'

type Tester = TestConvex<typeof schema>

const giver = { subject: 'giver', email: 'giver@example.com' }

async function sign(body: string, secret = SECRET) {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign'],
  )
  const bytes = await crypto.subtle.sign('HMAC', key, encoder.encode(body))
  return Array.from(new Uint8Array(bytes), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
}

async function hook(t: Tester, event: string, data: object, secret = SECRET) {
  const body = JSON.stringify({ event, data: { domain: 'test', ...data } })
  const signature = await sign(body, secret)
  const response = await t.fetch('/paystack', {
    method: 'POST',
    headers: { 'x-paystack-signature': signature },
    body,
  })
  return response.status
}

const charge = (reference: string, amount: string, more: object = {}) => ({
  reference,
  amount: JSON.parse(amount),
  fees: 14792,
  currency: 'NGN',
  paid_at: new Date().toISOString(),
  customer: { customer_code: 'CUS_one' },
  ...more,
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

const openTip = (t: Tester, creatorId: string, userId = 'giver') =>
  t.mutation(internal.payments.openGift, {
    userId,
    creatorId,
    kind: 'tip',
    amount: '1,000',
  })

const payments = (t: Tester) =>
  t.run((ctx) => ctx.db.query('payments').collect())
const memberships = (t: Tester) =>
  t.run((ctx) => ctx.db.query('memberships').collect())
const earnings = (t: Tester) =>
  t.withIdentity({ subject: 'maker' }).query(api.payments.earnings, {})

beforeEach(() => {
  vi.stubEnv('PAYSTACK_SECRET_KEY', SECRET)
  vi.stubEnv('PAYSTACK_PLAN_CODE', PLAN)
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test('money has one parser and keeps kobo', () => {
  expect(parseNaira('₦1,000')).toBe(100_000n)
  expect(parseNaira('1500.5')).toBe(150_050n)
  for (const wrong of ['', '-5', '1,00', '1.234', '1e3', 'ten']) {
    expect(parseNaira(wrong)).toBeNull()
  }
  expect(parseKobo('100000')).toBe(100_000n)
  expect(parseKobo(12.5)).toBeNull()
  expect(showNaira(150_050n)).toBe('₦1,500.50')
  expect(showNaira(100_000n)).toBe('₦1,000')
  expect(parseUsdCents('5')).toBe(500n)
  expect(parseUsdCents('$66.66')).toBe(6_666n)
  expect(parseUsdCents('5.5')).toBe(550n)
  for (const wrong of ['', '-1', '1.234', 'abc', '1000']) {
    expect(parseUsdCents(wrong)).toBeNull()
  }
  expect(showUsd(500n)).toBe('$5')
  expect(showUsd(555n)).toBe('$5.55')
  expect(usdPrice(500n)).toBe(5)
  expect(legacyGiftShares(100_000n)).toEqual({
    commission: 20_000n,
    creatorShare: 80_000n,
  })
  expect(platformFeeOf(100_000n)).toBe(5_000n)
  expect(paystackGiftCharge(100_000n)).toEqual({
    charge: 119_792n,
    platformFee: 5_000n,
    estimatedFee: 14_792n,
  })
  expect(whopGiftCharge(200n)).toEqual({
    giftCents: 200n,
    chargeCents: 252n,
    platformCents: 10n,
    feeCents: 42n,
  })
  expect(whopGiftCharge(500n)).toEqual({
    giftCents: 500n,
    chargeCents: 582n,
    platformCents: 25n,
    feeCents: 57n,
  })
  expect(whopGiftCharge(1_000n).chargeCents).toBe(1_131n)
  expect(whopGiftCharge(6_666n).chargeCents).toBe(7_362n)
  expect(settledGiftShares(750_000n, 873_000n, 81_000n)).toEqual({
    commission: 37_500n,
    creatorShare: 754_500n,
  })
  expect(settledGiftShares(750_000n, 873_000n, 54_000n)).toEqual({
    commission: 37_500n,
    creatorShare: 781_500n,
  })
  const settled = { commission: 37_500n, creatorShare: 754_500n }
  expect(refundedGiftShares(settled, 0n)).toEqual(settled)
  expect(refundedGiftShares(settled, 1n)).toEqual({
    commission: 37_500n,
    creatorShare: 754_499n,
  })
  expect(refundedGiftShares(settled, 291_000n)).toEqual({
    commission: 23_722n,
    creatorShare: 477_278n,
  })
  expect(refundedGiftShares(settled, 873_000n)).toEqual({
    commission: 0n,
    creatorShare: 0n,
  })
  const overrun = settledGiftShares(750_000n, 873_000n, 100_000n)
  expect(overrun).toEqual({ commission: 23_000n, creatorShare: 750_000n })
  expect(refundedGiftShares(overrun, 1n)).toEqual({
    commission: 23_000n,
    creatorShare: 749_999n,
  })
  expect(settledGiftShares(750_000n, 873_000n, 150_000n)).toEqual({
    commission: 0n,
    creatorShare: 723_000n,
  })
})

describe('Paystack messages', () => {
  test('only a message with the right signature changes a payment', async () => {
    const t = convexTest(schema, modules)
    const { reference } = await openTip(t, await creatorPage(t))
    const paid = charge(reference, '119792')

    expect(await hook(t, 'charge.success', paid, 'another secret')).toBe(401)
    expect((await payments(t))[0]?.status).toBe('started')
    expect((await earnings(t))?.total).toBe('₦0')

    expect(await hook(t, 'charge.success', paid)).toBe(200)
    expect(await hook(t, 'charge.success', paid)).toBe(200)
    expect(await payments(t)).toHaveLength(1)
    expect(await earnings(t)).toMatchObject({ test: true, total: '₦1,000' })
  })

  test('a wrong amount is not a payment', async () => {
    const t = convexTest(schema, modules)
    const { reference } = await openTip(t, await creatorPage(t))
    await hook(t, 'charge.success', charge(reference, '100'))
    expect((await payments(t))[0]?.status).toBe('started')
  })

  test('a refund lowers what the creator earned', async () => {
    const t = convexTest(schema, modules)
    const { reference } = await openTip(t, await creatorPage(t))
    await hook(t, 'charge.success', charge(reference, '119792'))
    const back = { transaction_reference: reference, amount: '40000' }
    await hook(t, 'refund.processed', back)
    await hook(t, 'refund.processed', back)
    expect((await earnings(t))?.total).toBe('₦619.04')
    await hook(t, 'refund.processed', { ...back, amount: '119792' })
    expect((await earnings(t))?.total).toBe('₦0')
    expect((await payments(t))[0]?.status).toBe('refunded')
  })

  test('a membership starts, renews, fails and ends', async () => {
    const t = convexTest(schema, modules)
    const asGiver = t.withIdentity(giver)
    const state = async () =>
      (await asGiver.query(api.membership.mine, {}))?.status ?? null
    const plan = { plan: { plan_code: PLAN } }
    const subscription = {
      subscription_code: 'SUB_one',
      customer: { customer_code: 'CUS_one' },
    }
    const { reference } = await t.mutation(internal.payments.openMembership, {
      userId: 'giver',
      term: 'monthly',
    })

    await hook(t, 'subscription.create', subscription)
    expect(await state()).toBeNull()
    await hook(t, 'charge.success', charge(reference, '150000', plan))
    expect(await state()).toBe('active')
    await expect(
      t.mutation(internal.payments.openMembership, {
        userId: 'giver',
        term: 'monthly',
      }),
    ).rejects.toThrow('You already have Premium')

    await hook(t, 'invoice.payment_failed', {
      customer: { customer_code: 'CUS_one' },
      subscription: { subscription_code: 'SUB_one' },
    })
    expect(await state()).toBe('failing')
    await hook(t, 'charge.success', charge('renewal-one', '150000', plan))
    expect(await state()).toBe('active')
    expect(await payments(t)).toHaveLength(2)

    await hook(t, 'subscription.disable', subscription)
    expect(await state()).toBeNull()
    expect(await memberships(t)).toHaveLength(1)
  })

  test('a yearly Premium payment gives 12 months and a second one adds to it', async () => {
    const t = convexTest(schema, modules)
    const year = 365 * 24 * 60 * 60 * 1000
    const paidAt = Date.parse('2026-12-27T10:00:00.000Z')
    const stamp = new Date(paidAt).toISOString()
    const { reference } = await t.mutation(internal.payments.openMembership, {
      userId: 'giver',
      term: 'yearly',
    })
    await hook(
      t,
      'charge.success',
      charge(reference, '1000000', { paid_at: stamp }),
    )
    expect((await memberships(t))[0]?.paidUntil).toBe(paidAt + year)
    const asGiver = t.withIdentity(giver)
    expect(await asGiver.query(api.membership.premium, {})).toBe(true)
    expect((await asGiver.query(api.membership.mine, {}))?.status).toBe(
      'active',
    )
    const again = await t.mutation(internal.payments.openMembership, {
      userId: 'giver',
      term: 'yearly',
    })
    await hook(
      t,
      'charge.success',
      charge(again.reference, '1000000', { paid_at: stamp }),
    )
    const rows = await memberships(t)
    expect(rows).toHaveLength(1)
    expect(rows[0]?.paidUntil).toBe(paidAt + 2 * year)
  })

  test('Premium stays false without a paid membership', async () => {
    const t = convexTest(schema, modules)
    expect(await t.withIdentity(giver).query(api.membership.premium, {})).toBe(
      false,
    )
    expect(await t.query(api.membership.premium, {})).toBe(false)
  })
})

describe('gifts', () => {
  test('the server refuses a gift to yourself, a wrong amount and a hidden page', async () => {
    const t = convexTest(schema, modules)
    const creatorId = await creatorPage(t)
    await expect(openTip(t, creatorId, 'maker')).rejects.toThrow('yourself')
    for (const amount of ['499', '100,001', 'free']) {
      await expect(
        t.mutation(internal.payments.openGift, {
          userId: 'giver',
          creatorId,
          kind: 'tip',
          amount,
        }),
      ).rejects.toThrow()
    }
    await t.mutation(internal.moderation.hideCreator, { creatorId })
    await expect(openTip(t, creatorId)).rejects.toThrow('not open')
  })

  test('a personal gift opens only after the payment', async () => {
    const t = convexTest(schema, modules)
    const creatorId = await creatorPage(t)
    const { reference } = await t.mutation(internal.payments.openGift, {
      userId: 'giver',
      creatorId,
      kind: 'personal',
      amount: '2,000',
      workId: 'work-one',
      forName: 'Bola',
      greeting: 'Happy birthday',
    })
    const code = (await payments(t))[0]?.giftCode ?? ''
    expect(await t.query(api.payments.giftPage, { code })).toBeNull()
    await hook(t, 'charge.success', charge(reference, '229167'))
    expect(await t.query(api.payments.giftPage, { code })).toMatchObject({
      forName: 'Bola',
      greeting: 'Happy birthday',
      work: { title: 'First drawing' },
    })
  })

  test('a gift does not change what Discover counts', async () => {
    const t = convexTest(schema, modules)
    const asGiver = t.withIdentity(giver)
    const creatorId = await creatorPage(t)
    const before = await asGiver.query(api.discover.feed, {})
    const { reference } = await openTip(t, creatorId)
    await hook(t, 'charge.success', charge(reference, '119792'))
    expect(await asGiver.query(api.discover.feed, {})).toEqual(before)
  })
})

describe('gift commission and links', () => {
  test('the fan covers the fee and the creator keeps the gift', async () => {
    const t = convexTest(schema, modules)
    const creatorId = await creatorPage(t)
    const { reference } = await t.mutation(internal.payments.openGift, {
      userId: 'giver',
      creatorId,
      kind: 'tip',
      amount: '1,000',
      referrer: 'Fan_Page-NG',
    })
    expect((await payments(t))[0]?.referrer).toBe('fan_page-ng')
    await hook(t, 'charge.success', charge(reference, '119792'))
    const paid = (await payments(t))[0]
    expect(paid?.amount).toBe(100_000n)
    expect(paid?.chargeAmount).toBe(119_792n)
    expect(paid?.commission).toBe(5_000n)
    expect(paid?.creatorShare).toBe(100_000n)
    expect(await earnings(t)).toMatchObject({
      total: '₦1,000',
      gross: '₦1,000',
      fee: '₦147.92',
      commission: '₦50',
      creatorShare: '₦1,000',
    })
    const back = { transaction_reference: reference, amount: '40000' }
    await hook(t, 'refund.processed', back)
    expect(await earnings(t)).toMatchObject({
      gross: '₦619.04',
      commission: '₦30.96',
      creatorShare: '₦619.04',
    })
    const after = (await payments(t))[0]
    expect(after?.commission).toBe(3_096n)
    expect(after?.creatorShare).toBe(61_904n)
  })

  test('the ledger flags legacy and new gifts and sums each share', async () => {
    const t = convexTest(schema, modules)
    const creatorId = await creatorPage(t)
    await t.run((ctx) =>
      ctx.db.insert('payments', {
        reference: 'legacy-paid',
        kind: 'tip',
        status: 'paid',
        mode: 'test',
        userId: 'giver',
        creatorId,
        amount: 100_000n,
        fee: 1_500n,
        commission: 20_000n,
        creatorShare: 80_000n,
        createdAt: 1,
        paidAt: 1,
      }),
    )
    await t.run((ctx) =>
      ctx.db.insert('payments', {
        reference: 'circle-paid',
        kind: 'circle',
        status: 'paid',
        mode: 'test',
        userId: 'giver',
        creatorId,
        amount: 150_000n,
        createdAt: 2,
        paidAt: 2,
      }),
    )
    const { reference } = await openTip(t, creatorId)
    await hook(t, 'charge.success', charge(reference, '119792'))
    expect(await earnings(t)).toMatchObject({
      legacy: true,
      current: true,
      total: '₦1,800',
      gross: '₦1,800',
      commission: '₦250',
      creatorShare: '₦1,800',
      fee: '₦162.92',
    })
    const rows = (await earnings(t))?.gifts ?? []
    expect(rows.map((row) => row.amount)).toEqual(['₦1,000', '₦800'])
  })

  test('a bad referrer is ignored and gift pages hide hidden creators', async () => {
    const t = convexTest(schema, modules)
    const creatorId = await creatorPage(t)
    const { reference } = await t.mutation(internal.payments.openGift, {
      userId: 'giver',
      creatorId,
      kind: 'tip',
      amount: '500',
      referrer: 'bad ref with spaces',
    })
    expect(
      (await payments(t)).find((row) => row.reference === reference)?.referrer,
    ).toBeUndefined()
    expect(
      await t.query(api.payments.giftCreator, { creatorId }),
    ).toMatchObject({
      id: creatorId,
      name: 'Test maker',
      mode: 'test',
      works: [{ id: 'work-one', title: 'First drawing' }],
    })
    await t.run((ctx) =>
      ctx.db.insert('creators', {
        id: 'empty-page',
        ownerId: 'maker-two',
        name: 'Empty page',
        place: 'Lagos',
        medium: 'music',
        genre: 'highlife',
        mood: 'warm',
        about: 'No works yet.',
        declaredOwner: true,
        createdAt: 1,
        updatedAt: 1,
      }),
    )
    const listed = (await t.query(api.payments.giftCreators, {})).map(
      (item) => item.id,
    )
    expect(listed).toContain(creatorId)
    expect(listed).not.toContain('empty-page')
    await t.mutation(internal.moderation.hideCreator, { creatorId })
    expect(await t.query(api.payments.giftCreator, { creatorId })).toBeNull()
    expect(await t.query(api.payments.giftCreators, {})).toEqual([])
  })
})

describe('checkout', () => {
  test('a person gets the Paystack page, and the payment is checked on return', async () => {
    const t = convexTest(schema, modules)
    const asGiver = t.withIdentity(giver)
    const creatorId = await creatorPage(t)
    const sent: string[] = []
    let reference = ''
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      sent.push(url)
      if (init.method === 'POST') {
        const body = JSON.parse(String(init.body))
        reference = body.reference
        expect(body).toMatchObject({ email: giver.email, amount: '119792' })
        return Response.json({
          status: true,
          data: { authorization_url: 'https://checkout.example/one' },
        })
      }
      return Response.json({
        status: true,
        data: {
          status: 'success',
          domain: 'test',
          ...charge(reference, '119792'),
        },
      })
    })
    const gift = { creatorId, kind: 'tip' as const, amount: '1,000' }
    expect(await asGiver.action(api.payments.startGift, gift)).toEqual({
      url: 'https://checkout.example/one',
    })
    const stranger = t.withIdentity({ subject: 'stranger' })
    expect(
      await stranger.action(api.payments.confirm, { reference }),
    ).toBeNull()
    expect(
      await asGiver.action(api.payments.confirm, { reference }),
    ).toMatchObject({
      status: 'paid',
      amount: '₦1,000',
      charged: '₦1,197.92',
      refunded: null,
    })
    expect(sent).toHaveLength(2)

    await hook(t, 'refund.processed', {
      transaction_reference: reference,
      amount: '40000',
    })
    expect(
      await asGiver.action(api.payments.confirm, { reference }),
    ).toMatchObject({
      status: 'paid',
      amount: '₦1,000',
      charged: '₦1,197.92',
      refunded: '₦400',
    })
    await hook(t, 'refund.processed', {
      transaction_reference: reference,
      amount: '119792',
    })
    expect(
      await asGiver.action(api.payments.confirm, { reference }),
    ).toMatchObject({
      status: 'refunded',
      amount: '₦1,000',
      charged: '₦1,197.92',
      refunded: '₦1,197.92',
    })
  })

  test('a refused checkout is saved as failed', async () => {
    const t = convexTest(schema, modules)
    const creatorId = await creatorPage(t)
    vi.stubGlobal('fetch', async () =>
      Response.json({ status: false }, { status: 400 }),
    )
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await expect(
      t.withIdentity(giver).action(api.payments.startGift, {
        creatorId,
        kind: 'tip',
        amount: '1,000',
      }),
    ).rejects.toThrow('Paystack did not accept this')
    expect((await payments(t))[0]?.status).toBe('failed')
  })

  test('without a test key, or with a live key only, payments stay closed', async () => {
    const t = convexTest(schema, modules)
    const creatorId = await creatorPage(t)
    for (const key of ['', 'sk_live_key']) {
      vi.stubEnv('PAYSTACK_SECRET_KEY', key)
      expect(await t.query(api.payments.openMode, {})).toBeNull()
      await expect(openTip(t, creatorId)).rejects.toThrow('not open yet')
    }
  })
})

test('deleting an account keeps the amount and removes the person', async () => {
  const t = convexTest(schema, modules)
  const { reference } = await openTip(t, await creatorPage(t))
  await hook(t, 'charge.success', charge(reference, '119792'))
  const asGiver = t.withIdentity(giver)
  while (!(await asGiver.mutation(api.account.deleteEverything, {})).finished);
  const [payment] = await payments(t)
  expect(payment).toMatchObject({ status: 'paid', amount: 100_000n })
  expect(payment?.userId).toBeUndefined()
})

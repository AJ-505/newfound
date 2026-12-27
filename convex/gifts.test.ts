import { convexTest } from 'convex-test'
import type { TestConvex } from 'convex-test'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { api, internal } from './_generated/api'
import type { Doc } from './_generated/dataModel'
import schema from './schema'

const modules = import.meta.glob(['./**/*.ts', '!./**/*.test.ts'])
type Tester = TestConvex<typeof schema>

async function page(t: Tester) {
  return t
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
}

async function addPayment(
  t: Tester,
  row: Partial<Doc<'payments'>> & { reference: string },
) {
  await t.run((ctx) =>
    ctx.db.insert('payments', {
      kind: 'tip',
      status: 'paid',
      mode: 'test',
      userId: 'buyer',
      amount: 100_000n,
      createdAt: 1,
      ...row,
    }),
  )
}

beforeEach(() => {
  vi.stubEnv('PAYSTACK_SECRET_KEY', 'sk_test_only_for_this_test')
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('gift wall', () => {
  test('an empty real creator has an empty wall', async () => {
    const t = convexTest(schema, modules)
    const { id } = await page(t)
    expect(await t.query(api.gifts.recent, { creatorId: id })).toEqual({
      count: 0,
      first: null,
      recent: [],
    })
  })

  test('the wall counts paid gifts in mode, hides amounts and keeps eight newest', async () => {
    const t = convexTest(schema, modules)
    const { id } = await page(t)
    await addPayment(t, {
      reference: 'a',
      creatorId: id,
      publicName: 'Ada',
      paidAt: 10,
    })
    for (let index = 1; index <= 9; index += 1) {
      await addPayment(t, {
        reference: `g${index}`,
        creatorId: id,
        kind: index % 2 === 0 ? 'personal' : 'tip',
        paidAt: 10 + index,
      })
    }
    await addPayment(t, {
      reference: 'refunded',
      creatorId: id,
      status: 'refunded',
      paidAt: 99,
    })
    await addPayment(t, {
      reference: 'failed',
      creatorId: id,
      status: 'failed',
      paidAt: 99,
    })
    await addPayment(t, {
      reference: 'started',
      creatorId: id,
      status: 'started',
      paidAt: 99,
    })
    await addPayment(t, {
      reference: 'live',
      creatorId: id,
      mode: 'live',
      paidAt: 99,
    })
    await addPayment(t, {
      reference: 'member',
      creatorId: id,
      kind: 'membership',
      paidAt: 99,
    })
    const wall = await t.query(api.gifts.recent, { creatorId: id })
    expect(wall.count).toBe(10)
    expect(wall.first).toEqual({ name: 'Ada', kind: 'tip', at: 10 })
    expect(wall.recent).toHaveLength(8)
    expect(wall.recent[0]?.at).toBe(19)
    expect(JSON.stringify(wall)).not.toContain('amount')
    expect(JSON.stringify(wall)).not.toContain('userId')
  })

  test('hidden creators show an empty wall', async () => {
    const t = convexTest(schema, modules)
    const { id } = await page(t)
    await addPayment(t, { reference: 'a', creatorId: id, paidAt: 10 })
    await t.run((ctx) =>
      ctx.db
        .query('creators')
        .collect()
        .then((rows) => rows[0] && ctx.db.patch(rows[0]._id, { hiddenAt: 1 })),
    )
    expect(await t.query(api.gifts.recent, { creatorId: id })).toEqual({
      count: 0,
      first: null,
      recent: [],
    })
  })
})

describe('gift names, notes and server lists', () => {
  test('openGift stores a valid public name and refuses bad ones', async () => {
    const t = convexTest(schema, modules)
    const { id } = await page(t)
    const { reference } = await t.mutation(internal.payments.openGift, {
      userId: 'buyer',
      creatorId: id,
      kind: 'tip',
      amount: '1,000',
      publicName: ' Ada O ',
    })
    const rows = await t.run((ctx) => ctx.db.query('payments').collect())
    expect(rows.find((row) => row.reference === reference)?.publicName).toBe(
      'Ada O',
    )
    const plain = await t.mutation(internal.payments.openGift, {
      userId: 'buyer',
      creatorId: id,
      kind: 'tip',
      amount: '1,000',
    })
    const all = await t.run((ctx) => ctx.db.query('payments').collect())
    expect(
      all.find((row) => row.reference === plain.reference)?.publicName,
    ).toBeUndefined()
    for (const bad of [
      'A',
      'a'.repeat(25),
      'me@example.com',
      'https://x.com/a',
      '1234567',
      'Ada_!',
    ]) {
      await expect(
        t.mutation(internal.payments.openGift, {
          userId: 'buyer',
          creatorId: id,
          kind: 'tip',
          amount: '1,000',
          publicName: bad,
        }),
      ).rejects.toThrow('Write a name of 2 to 24 letters for the wall')
    }
  })

  test('thanks note saves, rejects 161 and clears, and shows on ownPayment and feed', async () => {
    const t = convexTest(schema, modules)
    const { id } = await page(t)
    const maker = t.withIdentity({ subject: 'maker' })
    const base = {
      name: 'Test maker',
      place: 'Enugu',
      medium: 'drawings',
      genre: 'ink',
      mood: 'warm',
      about: 'Test profile only.',
    }
    const note = 'Thank you for backing my work.'
    await maker.mutation(api.studio.updateCreator, {
      ...base,
      thanksNote: note,
    })
    const studio = await maker.query(api.studio.studioData, {})
    expect(studio?.creator?.thanksNote).toBe(note)
    await expect(
      maker.mutation(api.studio.updateCreator, {
        ...base,
        thanksNote: 'a'.repeat(161),
      }),
    ).rejects.toThrow('too long')
    await maker.mutation(api.studio.updateCreator, { ...base, thanksNote: '' })
    const cleared = await maker.query(api.studio.studioData, {})
    expect(cleared?.creator?.thanksNote).toBe('')
    await maker.mutation(api.studio.updateCreator, {
      ...base,
      thanksNote: note,
    })
    await addPayment(t, {
      reference: 'mine',
      creatorId: id,
      userId: 'buyer',
      publicName: 'Ada',
      paidAt: 50,
    })
    const own = await t.query(internal.payments.ownPayment, {
      reference: 'mine',
      userId: 'buyer',
    })
    expect(own?.thanksNote).toBe(note)
    expect(own?.creatorName).toBe('Test maker')
    expect(own?.creatorId).toBe(id)
    const earnings = await maker.query(api.payments.earnings, {})
    expect(earnings?.gifts[0]).toMatchObject({ name: 'Ada', kind: 'tip' })
    await t.run((ctx) =>
      ctx.db.insert('works', {
        id: 'w1',
        creatorId: id,
        ownerId: 'maker',
        title: 'First drawing',
        kind: 'picture',
        declaredOwner: true,
        createdAt: 1,
      }),
    )
    const feed = await t.query(api.discover.feed, {})
    expect(feed.realCreators[0]?.thanksNote).toBe(note)
  })

  test('viewer returns ownCreatorId and gift history newest first', async () => {
    const t = convexTest(schema, modules)
    const { id } = await page(t)
    await addPayment(t, { reference: 'old', creatorId: id, paidAt: 10 })
    await addPayment(t, {
      reference: 'new',
      creatorId: id,
      kind: 'personal',
      paidAt: 30,
    })
    await addPayment(t, {
      reference: 'refund',
      creatorId: id,
      status: 'refunded',
      paidAt: 20,
    })
    await addPayment(t, {
      reference: 'other',
      userId: 'other',
      creatorId: id,
      paidAt: 40,
    })
    await addPayment(t, {
      reference: 'circle',
      creatorId: id,
      kind: 'circle',
      paidAt: 40,
    })
    const makerView = await t
      .withIdentity({ subject: 'maker' })
      .query(api.discover.viewer, {})
    expect(makerView?.ownCreatorId).toBe(id)
    const buyerView = await t
      .withIdentity({ subject: 'buyer' })
      .query(api.discover.viewer, {})
    expect(buyerView?.ownCreatorId).toBeNull()
    expect(buyerView?.gifts.map((gift) => gift.paidAt)).toEqual([30, 20, 10])
    expect(
      buyerView?.gifts.every((gift) => gift.kind !== ('membership' as never)),
    ).toBe(true)
  })

  test('withdrawName clears only the caller and account deletion clears names', async () => {
    const t = convexTest(schema, modules)
    const { id } = await page(t)
    await addPayment(t, {
      reference: 'a',
      creatorId: id,
      userId: 'buyer',
      publicName: 'Ada',
    })
    await addPayment(t, {
      reference: 'b',
      creatorId: id,
      userId: 'buyer',
      publicName: 'Ada B',
    })
    await addPayment(t, {
      reference: 'c',
      creatorId: id,
      userId: 'other',
      publicName: 'Bola',
    })
    await expect(t.mutation(api.gifts.withdrawName, {})).rejects.toThrow(
      'Sign in required',
    )
    const result = await t
      .withIdentity({ subject: 'buyer' })
      .mutation(api.gifts.withdrawName, {})
    expect(result.cleared).toBe(2)
    const rows = await t.run((ctx) => ctx.db.query('payments').collect())
    expect(
      rows.find((row) => row.reference === 'a')?.publicName,
    ).toBeUndefined()
    expect(rows.find((row) => row.reference === 'c')?.publicName).toBe('Bola')
    await addPayment(t, {
      reference: 'd',
      creatorId: id,
      userId: 'buyer',
      publicName: 'Ada C',
    })
    await t
      .withIdentity({ subject: 'buyer' })
      .mutation(api.account.deleteEverything, {})
    const after = await t.run((ctx) => ctx.db.query('payments').collect())
    expect(
      after.find((row) => row.reference === 'd')?.publicName,
    ).toBeUndefined()
  })
})

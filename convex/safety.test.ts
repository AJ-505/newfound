import { convexTest } from 'convex-test'
import type { TestConvex } from 'convex-test'
import { describe, expect, test } from 'vitest'
import { api, internal } from './_generated/api'
import { MAX_OPEN_REMOVALS } from './limits'
import schema from './schema'

const modules = import.meta.glob(['./**/*.ts', '!./**/*.test.ts'])

async function creatorWithWork(
  t: TestConvex<typeof schema>,
  subject: string,
  workId: string,
) {
  const { id: creatorId } = await t
    .withIdentity({ subject })
    .mutation(api.studio.createCreator, {
      name: `Page of ${subject}`,
      place: 'Enugu',
      medium: 'drawings',
      genre: 'ink',
      mood: 'warm',
      about: 'Test profile only.',
      declare: true,
    })
  const imageStorageId = await t.run((ctx) =>
    ctx.storage.store(new Blob(['picture'], { type: 'image/png' })),
  )
  await t.run((ctx) =>
    ctx.db.insert('works', {
      id: workId,
      creatorId,
      ownerId: subject,
      title: 'First drawing',
      kind: 'picture',
      imageStorageId,
      declaredOwner: true,
      createdAt: 1,
    }),
  )
  return { creatorId, imageStorageId }
}

describe('reports and removal requests', () => {
  test('a creator removes their own work, and a reported work can be hidden', async () => {
    const t = convexTest(schema, modules)
    const asAda = t.withIdentity({ subject: 'clerk_user_a' })
    const asBola = t.withIdentity({ subject: 'clerk_user_b' })
    const { imageStorageId } = await creatorWithWork(
      t,
      'clerk_user_a',
      'work-one',
    )
    const listed = async () =>
      (await asBola.query(api.discover.feed, {})).realCreators.length

    expect(await listed()).toBe(1)
    const report = { workId: 'work-one', reason: 'not-theirs' as const }
    await asBola.mutation(api.moderation.report, report)
    await asBola.mutation(api.moderation.report, report)
    expect(await t.query(internal.moderation.openReports, {})).toHaveLength(1)

    await t.mutation(internal.moderation.hideWork, { workId: 'work-one' })
    expect(await listed()).toBe(0)
    expect(await t.query(internal.moderation.openReports, {})).toEqual([])
    await t.mutation(internal.moderation.keepWork, { workId: 'work-one' })
    expect(await listed()).toBe(1)

    await expect(
      asBola.mutation(api.studio.removeWork, { workId: 'work-one' }),
    ).rejects.toThrow('only remove your own work')
    await asAda.mutation(api.moderation.report, report)
    expect(await t.query(internal.moderation.openReports, {})).toHaveLength(1)
    await asAda.mutation(api.studio.removeWork, { workId: 'work-one' })
    expect(await t.query(internal.moderation.openReports, {})).toEqual([])
    expect(await listed()).toBe(0)
    expect(await t.run((ctx) => ctx.storage.getUrl(imageStorageId))).toBeNull()
  })

  test('a reported creator is reviewed apart from their works', async () => {
    const t = convexTest(schema, modules)
    const asBola = t.withIdentity({ subject: 'clerk_user_b' })
    const { creatorId } = await creatorWithWork(t, 'clerk_user_a', 'work-one')
    const listed = async () =>
      (await asBola.query(api.discover.feed, {})).realCreators.length
    const report = { creatorId, reason: 'harmful' as const }

    expect(await asBola.mutation(api.moderation.reportCreator, report)).toEqual(
      { saved: true },
    )
    expect(await asBola.mutation(api.moderation.reportCreator, report)).toEqual(
      { saved: false },
    )
    await asBola.mutation(api.moderation.report, {
      workId: 'work-one',
      reason: 'other',
    })
    await expect(
      t.mutation(api.moderation.reportCreator, report),
    ).rejects.toThrow('Sign in required')

    await t.mutation(internal.moderation.hideCreator, { creatorId })
    expect(await listed()).toBe(0)
    const open = await t.query(internal.moderation.openReports, {})
    expect(open.map(({ about }) => about)).toEqual(['work'])
    await t.mutation(internal.moderation.keepCreator, { creatorId })
    expect(await listed()).toBe(1)
  })

  test('a person without an account asks for a removal, inside the limits', async () => {
    const t = convexTest(schema, modules)
    const request = {
      what: 'First drawing',
      reason: 'my-work' as const,
      details: 'I drew this.',
      contact: 'ada@example.com',
    }
    expect(await t.mutation(api.removals.ask, request)).toEqual({ saved: true })
    expect(await t.mutation(api.removals.ask, request)).toEqual({
      saved: false,
    })
    await expect(
      t.mutation(api.removals.ask, { ...request, contact: ' ' }),
    ).rejects.toThrow('way to reach you')

    const [open] = await t.query(internal.removals.openRequests, {})
    if (!open) throw new Error('The request was not saved')
    await t.mutation(internal.removals.closeRequest, { id: open._id })
    expect(await t.query(internal.removals.openRequests, {})).toEqual([])
    const closed = await t.run((ctx) => ctx.db.get(open._id))
    expect(closed?.contact).toBe('Deleted')

    await t.run(async (ctx) => {
      for (let index = 0; index < MAX_OPEN_REMOVALS; index += 1) {
        await ctx.db.insert('removals', { ...request, createdAt: index })
      }
    })
    await expect(
      t.mutation(api.removals.ask, { ...request, what: 'Another' }),
    ).rejects.toThrow('too many requests')
  })
})

describe('an account under the control of its owner', () => {
  test('a person asks for a membership once and can change their mind', async () => {
    const t = convexTest(schema, modules)
    const asAda = t.withIdentity({ subject: 'clerk_user_a' })
    expect(await t.query(api.membership.wanted, {})).toBe(false)
    await asAda.mutation(api.membership.toggleWanted, {})
    expect(await asAda.query(api.membership.wanted, {})).toBe(true)
    expect(await t.query(internal.membership.countWanted, {})).toBe(1)
    await asAda.mutation(api.membership.toggleWanted, {})
    expect(await t.query(internal.membership.countWanted, {})).toBe(0)
  })

  test('deleting an account removes all of it and nothing of other people', async () => {
    const t = convexTest(schema, modules)
    const asAda = t.withIdentity({ subject: 'clerk_user_a' })
    const asBola = t.withIdentity({ subject: 'clerk_user_b' })
    const ada = await creatorWithWork(t, 'clerk_user_a', 'work-ada')
    const { code } = await asAda.mutation(api.studio.createInvite, {})
    await asBola.mutation(api.studio.createCreator, {
      name: 'Bola Test',
      place: 'Ibadan',
      medium: 'drawings',
      genre: 'ink',
      mood: 'warm',
      about: 'Test profile only.',
      declare: true,
      inviteCode: code,
    })
    for (const person of [asAda, asBola]) {
      await person.mutation(api.events.markShown, {
        creatorId: 'creator-one',
        workId: 'work-one',
      })
      await person.mutation(api.membership.toggleWanted, {})
    }
    await asBola.mutation(api.moderation.reportCreator, {
      creatorId: ada.creatorId,
      reason: 'other',
    })

    while (!(await asAda.mutation(api.account.deleteEverything, {})).finished);

    const left = await t.run(async (ctx) =>
      JSON.stringify(
        await Promise.all([
          ctx.db.query('people').collect(),
          ctx.db.query('views').collect(),
          ctx.db.query('events').collect(),
          ctx.db.query('creators').collect(),
          ctx.db.query('works').collect(),
          ctx.db.query('invites').collect(),
          ctx.db.query('membershipInterest').collect(),
        ]),
      ),
    )
    expect(left).not.toContain('clerk_user_a')
    expect(left).toContain('clerk_user_b')
    expect(await t.query(internal.moderation.openReports, {})).toEqual([])
    expect(
      await t.run((ctx) => ctx.storage.getUrl(ada.imageStorageId)),
    ).toBeNull()
    expect((await asBola.query(api.studio.studioData, {}))?.creator?.name).toBe(
      'Bola Test',
    )
    await expect(t.mutation(api.account.deleteEverything, {})).rejects.toThrow(
      'Sign in required',
    )
  })
})

import { convexTest } from 'convex-test'
import { describe, expect, test } from 'vitest'
import { api, internal } from './_generated/api'
import schema from './schema'

const modules = import.meta.glob(['./**/*.ts', '!./**/*.test.ts'])

describe('saved responses and server rules', () => {
  test('a signed-in person is counted once for each creator they saw', async () => {
    const t = convexTest(schema, modules)
    const asAda = t.withIdentity({ subject: 'clerk_user_a' })
    await asAda.mutation(api.events.markShown, {
      creatorId: 'creator-one',
      workId: 'work-one',
    })
    await asAda.mutation(api.events.markShown, {
      creatorId: 'creator-one',
      workId: 'work-one',
    })
    const feed = await asAda.query(api.discover.feed, {})
    expect(feed.stats).toEqual([
      { creatorId: 'creator-one', shown: 1, finished: 0, returned: 0 },
    ])
    expect(feed.responses).toHaveLength(1)
    expect(feed.responses[0]?.accountId).not.toBe('clerk_user_a')
  })

  test('plays are not counted, and finish or repeat needs a shown event', async () => {
    const t = convexTest(schema, modules)
    const asAda = t.withIdentity({ subject: 'clerk_user_a' })
    for (let index = 0; index < 5; index += 1) {
      await asAda.mutation(api.events.record, {
        creatorId: 'creator-one',
        workId: 'work-one',
        type: 'play',
      })
    }
    await asAda.mutation(api.events.record, {
      creatorId: 'creator-one',
      workId: 'work-one',
      type: 'finish',
    })
    await asAda.mutation(api.events.record, {
      creatorId: 'creator-one',
      workId: 'work-one',
      type: 'repeat',
    })
    const beforeShow = await asAda.query(api.discover.feed, {})
    expect(beforeShow.stats).toEqual([])
    expect(beforeShow.responses).toEqual([])

    const asBola = t.withIdentity({ subject: 'clerk_user_b' })
    await asBola.mutation(api.events.record, {
      creatorId: 'creator-one',
      workId: 'work-one',
      type: 'finish',
    })
    expect((await asBola.query(api.discover.feed, {})).stats).toEqual([])

    await asAda.mutation(api.events.markShown, {
      creatorId: 'creator-one',
      workId: 'work-one',
    })
    const afterShow = await asAda.query(api.discover.feed, {})
    expect(afterShow.stats).toEqual([
      { creatorId: 'creator-one', shown: 1, finished: 1, returned: 1 },
    ])
  })

  test('many plays and finishes by one person still count once', async () => {
    const t = convexTest(schema, modules)
    const asAda = t.withIdentity({ subject: 'clerk_user_a' })
    await asAda.mutation(api.events.markShown, {
      creatorId: 'creator-one',
      workId: 'work-one',
    })
    for (let index = 0; index < 4; index += 1) {
      await asAda.mutation(api.events.record, {
        creatorId: 'creator-one',
        workId: 'work-one',
        type: 'finish',
      })
    }
    const feed = await asAda.query(api.discover.feed, {})
    expect(feed.stats).toEqual([
      { creatorId: 'creator-one', shown: 1, finished: 1, returned: 0 },
    ])
    expect(feed.responses).toHaveLength(1)
  })

  test('three people give three response rows with one account key each', async () => {
    const t = convexTest(schema, modules)
    const people = [
      { subject: 'clerk_a', finished: true, returned: true },
      { subject: 'clerk_b', finished: true, returned: false },
      { subject: 'clerk_c', finished: false, returned: false },
    ]
    for (const person of people) {
      const asPerson = t.withIdentity({ subject: person.subject })
      await asPerson.mutation(api.events.markShown, {
        creatorId: 'creator-one',
        workId: 'work-one',
      })
      if (person.finished) {
        await asPerson.mutation(api.events.record, {
          creatorId: 'creator-one',
          workId: 'work-one',
          type: 'finish',
        })
      }
      if (person.returned) {
        await asPerson.mutation(api.events.record, {
          creatorId: 'creator-one',
          workId: 'work-one',
          type: 'repeat',
        })
      }
    }
    const asAda = t.withIdentity({ subject: 'clerk_a' })
    const feed = await asAda.query(api.discover.feed, {})
    expect(feed.stats).toEqual([
      { creatorId: 'creator-one', shown: 3, finished: 2, returned: 1 },
    ])
    expect(feed.responses).toHaveLength(3)
    expect(
      new Set(feed.responses.map((row: { accountId: string }) => row.accountId))
        .size,
    ).toBe(3)
    expect(
      feed.responses.some((row: { accountId: string }) =>
        row.accountId.startsWith('clerk_'),
      ),
    ).toBe(false)
  })

  test('only signed-in people can save views or responses', async () => {
    const t = convexTest(schema, modules)
    await expect(
      t.mutation(api.events.markShown, {
        creatorId: 'creator-one',
        workId: 'work-one',
      }),
    ).rejects.toThrow('Sign in required')
    await expect(
      t.mutation(api.events.record, {
        creatorId: 'creator-one',
        workId: 'work-one',
        type: 'play',
      }),
    ).rejects.toThrow('Sign in required')
    await expect(
      t.mutation(api.people.setInterests, {
        medium: [],
        genre: [],
        mood: [],
      }),
    ).rejects.toThrow('Sign in required')
  })
})

describe('accounts, likes, interests and creator profiles', () => {
  test('interests are cleaned against the vocabulary and likes toggle', async () => {
    const t = convexTest(schema, modules)
    const asAda = t.withIdentity({ subject: 'clerk_user_a' })
    await asAda.mutation(api.people.setInterests, {
      medium: ['music', 'music', 'not-a-kind'],
      genre: ['highlife', 'invented'],
      mood: ['calm'],
    })
    await asAda.mutation(api.likes.toggle, {
      workId: 'work-one',
      creatorId: 'creator-one',
    })
    const feed = await asAda.query(api.discover.viewer, {})
    expect(feed?.interests).toEqual({
      medium: ['music'],
      genre: ['highlife'],
      mood: ['calm'],
    })
    expect(feed?.likes).toEqual(['work-one'])
    expect(
      feed?.events.some(
        (event: { type: string; workId: string | null }) =>
          event.type === 'like' && event.workId === 'work-one',
      ),
    ).toBe(true)

    await asAda.mutation(api.likes.toggle, {
      workId: 'work-one',
      creatorId: 'creator-one',
    })
    const next = await asAda.query(api.discover.viewer, {})
    expect(next?.likes).toEqual([])
  })

  test('a creator declares ownership, gets one profile, and invites another creator', async () => {
    const t = convexTest(schema, modules)
    const asAda = t.withIdentity({ subject: 'clerk_user_a' })
    const profile = {
      name: 'Ada Test',
      place: 'Enugu',
      medium: 'music',
      genre: 'highlife',
      mood: 'warm',
      about: 'Test profile only.',
      declare: false,
    }
    await expect(
      asAda.mutation(api.studio.createCreator, profile),
    ).rejects.toThrow('Confirm that the profile is yours')
    await asAda.mutation(api.studio.createCreator, {
      ...profile,
      declare: true,
    })
    await expect(
      asAda.mutation(api.studio.createCreator, {
        ...profile,
        declare: true,
      }),
    ).rejects.toThrow('already have a creator profile')

    const studio = await asAda.query(api.studio.studioData, {})
    if (!studio?.creator) throw new Error('creator profile missing')
    expect(studio.creator.name).toBe('Ada Test')
    expect(studio.works).toEqual([])

    const invite = await asAda.mutation(api.studio.createInvite, {})
    expect(invite.code).toHaveLength(10)
    const info = await asAda.query(api.studio.inviteInfo, {
      code: invite.code,
    })
    expect(info.status).toBe('open')
    expect(info.inviterName).toBe('Ada Test')

    const asBola = t.withIdentity({ subject: 'clerk_user_b' })
    await asBola.mutation(api.studio.createCreator, {
      ...profile,
      name: 'Bola Test',
      declare: true,
      inviteCode: invite.code,
    })
    const used = await asAda.query(api.studio.inviteInfo, {
      code: invite.code,
    })
    expect(used.status).toBe('used')
    const bola = await asBola.query(api.studio.studioData, {})
    if (!bola?.creator) throw new Error('invited creator profile missing')
    expect(bola.creator.name).toBe('Bola Test')
  })

  test('a creator does not raise the numbers of their own page', async () => {
    const t = convexTest(schema, modules)
    const asAda = t.withIdentity({ subject: 'clerk_user_a' })
    const asBola = t.withIdentity({ subject: 'clerk_user_b' })
    const { id: creatorId } = await asAda.mutation(api.studio.createCreator, {
      name: 'Ada Test',
      place: 'Enugu',
      medium: 'drawings',
      genre: 'ink',
      mood: 'warm',
      about: 'Test profile only.',
      declare: true,
    })
    const seen = { creatorId, workId: 'work-one' }
    for (const person of [asAda, asBola]) {
      await person.mutation(api.events.markShown, seen)
      await person.mutation(api.events.record, { ...seen, type: 'finish' })
    }
    expect((await asBola.query(api.discover.feed, {})).stats).toEqual([
      { creatorId, shown: 1, finished: 1, returned: 0 },
    ])
  })

  test('a creator removes their own work, and a reported work can be hidden', async () => {
    const t = convexTest(schema, modules)
    const asAda = t.withIdentity({ subject: 'clerk_user_a' })
    const asBola = t.withIdentity({ subject: 'clerk_user_b' })
    const { id: creatorId } = await asAda.mutation(api.studio.createCreator, {
      name: 'Ada Test',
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
        id: 'work-one',
        creatorId,
        ownerId: 'clerk_user_a',
        title: 'First drawing',
        kind: 'picture',
        imageStorageId,
        declaredOwner: true,
        createdAt: 1,
      }),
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
})

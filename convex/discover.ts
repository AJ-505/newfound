import { query } from './_generated/server'
import { currentUserId } from './lib'

export const feed = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx)
    const person = userId
      ? await ctx.db
          .query('people')
          .withIndex('by_user', (q) => q.eq('userId', userId))
          .unique()
      : null

    const creators = await ctx.db.query('creators').collect()
    const works = await ctx.db.query('works').collect()

    const worksByCreator = new Map<string, Array<Record<string, unknown>>>()
    for (const work of works) {
      const image = work.imageStorageId
        ? await ctx.storage.getUrl(work.imageStorageId)
        : null
      const audio = work.audioStorageId
        ? await ctx.storage.getUrl(work.audioStorageId)
        : null
      const video = work.videoStorageId
        ? await ctx.storage.getUrl(work.videoStorageId)
        : null
      const list = worksByCreator.get(work.creatorId) ?? []
      list.push({
        id: work.id,
        title: work.title,
        kind: work.kind,
        image,
        audio,
        video,
        width: work.width ?? null,
        height: work.height ?? null,
        seconds: work.seconds ?? null,
        focus: '50% 50%',
        tone: '#2a2a2e',
      })
      worksByCreator.set(work.creatorId, list)
    }

    const realCreators = creators
      .map((creator) => ({
        id: creator.id,
        name: creator.name,
        place: creator.place,
        medium: creator.medium,
        genre: creator.genre,
        mood: creator.mood,
        language: creator.language ?? null,
        about: creator.about,
        works: worksByCreator.get(creator.id) ?? [],
      }))
      .filter((creator) => creator.works.length > 0)

    const views = await ctx.db.query('views').collect()
    const events = await ctx.db.query('events').collect()

    const viewKeys = new Set(
      views.map((view) => `${view.userId}|${view.creatorId}`),
    )

    const finishedBy = new Map<string, Map<string, number>>()
    const returnedBy = new Map<string, Map<string, number>>()
    const remember = (
      store: Map<string, Map<string, number>>,
      creatorId: string,
      userIdKey: string,
      at: number,
    ) => {
      const byUser = store.get(creatorId) ?? new Map<string, number>()
      const previous = byUser.get(userIdKey)
      byUser.set(
        userIdKey,
        previous === undefined ? at : Math.max(previous, at),
      )
      store.set(creatorId, byUser)
    }

    for (const event of events) {
      if (!viewKeys.has(`${event.userId}|${event.creatorId}`)) continue
      if (event.type === 'finish') {
        remember(finishedBy, event.creatorId, event.userId, event.at)
      }
      if (event.type === 'repeat') {
        remember(returnedBy, event.creatorId, event.userId, event.at)
      }
    }

    const shownCounts = new Map<string, number>()
    const responses: Array<{
      accountId: string
      creatorId: string
      at: number
      finished: boolean
      returned: boolean
    }> = []
    for (const view of views) {
      shownCounts.set(
        view.creatorId,
        (shownCounts.get(view.creatorId) ?? 0) + 1,
      )
      const finishAt = finishedBy.get(view.creatorId)?.get(view.userId)
      const returnAt = returnedBy.get(view.creatorId)?.get(view.userId)
      const times = [view.at, finishAt ?? 0, returnAt ?? 0]
      responses.push({
        accountId: view.accountKey,
        creatorId: view.creatorId,
        at: Math.max(...times),
        finished: finishAt !== undefined,
        returned: returnAt !== undefined,
      })
    }

    const stats = [...shownCounts.entries()].map(([creatorId, shown]) => ({
      creatorId,
      shown,
      finished: finishedBy.get(creatorId)?.size ?? 0,
      returned: returnedBy.get(creatorId)?.size ?? 0,
    }))

    const interests = userId
      ? await ctx.db
          .query('interests')
          .withIndex('by_user', (q) => q.eq('userId', userId))
          .unique()
      : null

    const likes = userId
      ? await ctx.db
          .query('likes')
          .withIndex('by_user', (q) => q.eq('userId', userId))
          .collect()
      : []

    const ownEvents = userId ? events.filter((e) => e.userId === userId) : []

    const history = [
      ...ownEvents.map((event) => ({
        creatorId: event.creatorId,
        workId: event.workId ?? null,
        type: event.type,
        at: event.at,
      })),
      ...likes.map((like) => ({
        creatorId: like.creatorId,
        workId: like.workId,
        type: 'like' as const,
        at: like.createdAt,
      })),
    ]

    return {
      realCreators,
      stats,
      responses,
      viewer: {
        accountKey: person?.accountKey ?? null,
        likes: likes.map((like) => like.workId),
        interests: {
          medium: interests?.medium ?? [],
          genre: interests?.genre ?? [],
          mood: interests?.mood ?? [],
        },
        events: history,
      },
    }
  },
})

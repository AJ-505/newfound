import { query } from './_generated/server'
import type { QueryCtx } from './_generated/server'
import type { Doc } from './_generated/dataModel'
import { GIFT_RULES } from './giftRules'
import { currentUserId } from './lib'
import { presentWork } from './media'

type Answer = { finished: boolean; returned: boolean; at: number }

async function realCreators(ctx: QueryCtx) {
  const all = await ctx.db.query('creators').collect()
  const creators = all.filter((creator) => creator.hiddenAt === undefined)
  const listed = await Promise.all(
    creators.map(async (creator) => {
      const works = await ctx.db
        .query('works')
        .withIndex('by_creator', (q) => q.eq('creatorId', creator.id))
        .collect()
      const visible = works.filter((work) => work.hiddenAt === undefined)
      return {
        id: creator.id,
        name: creator.name,
        place: creator.place,
        medium: creator.medium,
        genre: creator.genre,
        mood: creator.mood,
        language: creator.language ?? null,
        about: creator.about,
        links: creator.links ?? [],
        thanksNote: creator.thanksNote ?? null,
        works: await Promise.all(visible.map((work) => presentWork(ctx, work))),
      }
    }),
  )
  return listed.filter((creator) => creator.works.length > 0)
}

function answersOf(events: readonly Doc<'events'>[]) {
  const answers = new Map<string, Answer>()
  for (const event of events) {
    if (event.type !== 'finish' && event.type !== 'repeat') continue
    const key = `${event.userId}|${event.creatorId}`
    const known = answers.get(key)
    answers.set(key, {
      finished: known?.finished === true || event.type === 'finish',
      returned: known?.returned === true || event.type === 'repeat',
      at: Math.max(known?.at ?? 0, event.at),
    })
  }
  return answers
}

function responseRows(
  views: readonly Doc<'views'>[],
  events: readonly Doc<'events'>[],
) {
  const answers = answersOf(events)
  const aliases = new Map<string, string>()
  const aliasOf = (accountKey: string) => {
    const alias = aliases.get(accountKey) ?? `person-${aliases.size + 1}`
    aliases.set(accountKey, alias)
    return alias
  }
  return views.map((view) => {
    const answer = answers.get(`${view.userId}|${view.creatorId}`)
    return {
      accountId: aliasOf(view.accountKey),
      creatorId: view.creatorId,
      at: Math.max(view.at, answer?.at ?? 0),
      finished: answer?.finished ?? false,
      returned: answer?.returned ?? false,
    }
  })
}

function totals(responses: ReturnType<typeof responseRows>) {
  const stats = new Map<
    string,
    { creatorId: string; shown: number; finished: number; returned: number }
  >()
  for (const { creatorId, finished, returned } of responses) {
    const stat = stats.get(creatorId) ?? {
      creatorId,
      shown: 0,
      finished: 0,
      returned: 0,
    }
    stat.shown += 1
    stat.finished += Number(finished)
    stat.returned += Number(returned)
    stats.set(creatorId, stat)
  }
  return [...stats.values()]
}

export const feed = query({
  args: {},
  handler: async (ctx) => {
    const [creators, views, events] = await Promise.all([
      realCreators(ctx),
      ctx.db.query('views').collect(),
      ctx.db.query('events').collect(),
    ])
    const responses = responseRows(views, events)
    return { realCreators: creators, stats: totals(responses), responses }
  },
})

export const viewer = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx)
    if (!userId) return null
    const [interests, likes, events, own, paymentRows] = await Promise.all([
      ctx.db
        .query('interests')
        .withIndex('by_user', (q) => q.eq('userId', userId))
        .unique(),
      ctx.db
        .query('likes')
        .withIndex('by_user', (q) => q.eq('userId', userId))
        .collect(),
      ctx.db
        .query('events')
        .withIndex('by_user', (q) => q.eq('userId', userId))
        .order('desc')
        .take(500),
      ctx.db
        .query('creators')
        .withIndex('by_owner', (q) => q.eq('ownerId', userId))
        .unique(),
      ctx.db
        .query('payments')
        .withIndex('by_user', (q) => q.eq('userId', userId))
        .order('desc')
        .take(100),
    ])
    const gifts = paymentRows
      .filter(
        (row) =>
          (row.kind === 'tip' || row.kind === 'personal') &&
          (row.status === 'paid' || row.status === 'refunded') &&
          row.creatorId !== undefined,
      )
      .sort((a, b) => (b.paidAt ?? b.createdAt) - (a.paidAt ?? a.createdAt))
      .slice(0, GIFT_RULES.giftListMax)
      .map((row) => ({
        creatorId: row.creatorId as string,
        kind: row.kind as 'tip' | 'personal',
        paidAt: row.paidAt ?? row.createdAt,
      }))
    return {
      ownCreatorId: own?.id ?? null,
      gifts,
      likes: likes.map((like) => like.workId),
      interests: {
        medium: interests?.medium ?? [],
        genre: interests?.genre ?? [],
        mood: interests?.mood ?? [],
      },
      events: [
        ...events.map(({ creatorId, workId, type, at }) => ({
          creatorId,
          workId: workId ?? null,
          type,
          at,
        })),
        ...likes.map(({ creatorId, workId, createdAt }) => ({
          creatorId,
          workId,
          type: 'like' as const,
          at: createdAt,
        })),
      ],
    }
  },
})

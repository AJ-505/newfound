import { v } from 'convex/values'
import { mutation } from './_generated/server'
import type { MutationCtx } from './_generated/server'
import { ensurePerson, requireText, requireUserId } from './lib'

const DAY = 86_400_000

async function ownsCreator(
  ctx: MutationCtx,
  userId: string,
  creatorId: string,
) {
  const own = await ctx.db
    .query('creators')
    .withIndex('by_owner', (q) => q.eq('ownerId', userId))
    .unique()
  return own?.id === creatorId
}

export const markShown = mutation({
  args: {
    creatorId: v.string(),
    workId: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const creatorId = requireText(args.creatorId, 'creator', 100)
    const workId = requireText(args.workId, 'work', 100)
    if (await ownsCreator(ctx, userId, creatorId)) return { saved: false }
    const existing = await ctx.db
      .query('views')
      .withIndex('by_user_creator', (q) =>
        q.eq('userId', userId).eq('creatorId', creatorId),
      )
      .first()
    if (existing) return { saved: false }
    const person = await ensurePerson(ctx, userId)
    await ctx.db.insert('views', {
      userId,
      accountKey: person.accountKey,
      creatorId,
      workId,
      at: Date.now(),
    })
    return { saved: true }
  },
})

export const record = mutation({
  args: {
    creatorId: v.string(),
    workId: v.optional(v.string()),
    type: v.union(
      v.literal('open'),
      v.literal('play'),
      v.literal('finish'),
      v.literal('repeat'),
      v.literal('skip'),
    ),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const creatorId = requireText(args.creatorId, 'creator', 100)
    const workId = args.workId
      ? requireText(args.workId, 'work', 100)
      : undefined
    if (await ownsCreator(ctx, userId, creatorId)) return { saved: false }
    const now = Date.now()
    const today = await ctx.db
      .query('events')
      .withIndex('by_user_creator', (q) =>
        q.eq('userId', userId).eq('creatorId', creatorId),
      )
      .collect()
    const duplicate = today.some(
      (event) =>
        event.type === args.type &&
        event.workId === workId &&
        Math.floor(event.at / DAY) === Math.floor(now / DAY),
    )
    if (duplicate) return { saved: false }
    const person = await ensurePerson(ctx, userId)
    await ctx.db.insert('events', {
      userId,
      accountKey: person.accountKey,
      creatorId,
      workId,
      type: args.type,
      at: now,
    })
    return { saved: true }
  },
})

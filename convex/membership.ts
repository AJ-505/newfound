import { internalQuery, mutation, query } from './_generated/server'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { currentUserId, requireUserId } from './lib'

const interestOf = (ctx: QueryCtx | MutationCtx, userId: string) =>
  ctx.db
    .query('membershipInterest')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .unique()

export const wanted = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx)
    return userId !== null && (await interestOf(ctx, userId)) !== null
  },
})

export const toggleWanted = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx)
    const existing = await interestOf(ctx, userId)
    if (existing) await ctx.db.delete(existing._id)
    else {
      await ctx.db.insert('membershipInterest', {
        userId,
        createdAt: Date.now(),
      })
    }
    return { wanted: !existing }
  },
})

export const countWanted = internalQuery({
  args: {},
  handler: async (ctx) =>
    (await ctx.db.query('membershipInterest').collect()).length,
})

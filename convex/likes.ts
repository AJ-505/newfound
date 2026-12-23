import { v } from 'convex/values'
import { mutation } from './_generated/server'
import { requireText, requireUserId } from './lib'

export const toggle = mutation({
  args: {
    workId: v.string(),
    creatorId: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const workId = requireText(args.workId, 'work', 100)
    const creatorId = requireText(args.creatorId, 'creator', 100)
    const existing = await ctx.db
      .query('likes')
      .withIndex('by_user_work', (q) =>
        q.eq('userId', userId).eq('workId', workId),
      )
      .unique()
    if (existing) {
      await ctx.db.delete(existing._id)
      return { liked: false }
    }
    await ctx.db.insert('likes', {
      userId,
      workId,
      creatorId,
      createdAt: Date.now(),
    })
    return { liked: true }
  },
})

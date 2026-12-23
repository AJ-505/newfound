import { v } from 'convex/values'
import { mutation } from './_generated/server'
import { cleanInterests, ensurePerson, requireUserId } from './lib'

export const ensure = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx)
    const person = await ensurePerson(ctx, userId)
    return { accountKey: person.accountKey }
  },
})

export const setInterests = mutation({
  args: {
    medium: v.array(v.string()),
    genre: v.array(v.string()),
    mood: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const interests = {
      medium: cleanInterests('medium', args.medium),
      genre: cleanInterests('genre', args.genre),
      mood: cleanInterests('mood', args.mood),
    }
    const now = Date.now()
    const existing = await ctx.db
      .query('interests')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .unique()
    if (existing) {
      await ctx.db.patch(existing._id, { ...interests, updatedAt: now })
    } else {
      await ctx.db.insert('interests', {
        userId,
        ...interests,
        updatedAt: now,
      })
    }
    return interests
  },
})

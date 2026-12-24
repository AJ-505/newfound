import { ConvexError, v } from 'convex/values'
import { internalMutation, internalQuery, mutation } from './_generated/server'
import { requireText } from './lib'
import { LIMITS, MAX_OPEN_REMOVALS } from './limits'
import { removalReason } from './schema'

export const ask = mutation({
  args: {
    what: v.string(),
    reason: removalReason,
    details: v.string(),
    contact: v.string(),
  },
  handler: async (ctx, args) => {
    const request = {
      what: requireText(args.what, 'link or a title', LIMITS.what),
      reason: args.reason,
      details: requireText(args.details, 'short explanation', LIMITS.details),
      contact: requireText(args.contact, 'way to reach you', LIMITS.contact),
    }
    const open = await ctx.db
      .query('removals')
      .withIndex('by_closed', (q) => q.eq('closedAt', undefined))
      .take(MAX_OPEN_REMOVALS)
    if (open.length === MAX_OPEN_REMOVALS) {
      throw new ConvexError('We have too many requests now. Try again tomorrow')
    }
    const known = open.some(
      ({ what, contact }) =>
        what === request.what && contact === request.contact,
    )
    if (known) return { saved: false }
    await ctx.db.insert('removals', { ...request, createdAt: Date.now() })
    return { saved: true }
  },
})

export const openRequests = internalQuery({
  args: {},
  handler: async (ctx) =>
    await ctx.db
      .query('removals')
      .withIndex('by_closed', (q) => q.eq('closedAt', undefined))
      .take(MAX_OPEN_REMOVALS),
})

export const closeRequest = internalMutation({
  args: { id: v.id('removals') },
  handler: async (ctx, { id }) => {
    await ctx.db.patch(id, { closedAt: Date.now(), contact: 'Deleted' })
  },
})

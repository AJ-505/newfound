import { internal } from './_generated/api'
import { mutation } from './_generated/server'
import type { MutationCtx } from './_generated/server'
import { requireUserId } from './lib'
import { closeCreatorReports } from './moderation'
import { deleteWork } from './works'

const ROWS_PER_CALL = 1000

async function deleteWorks(ctx: MutationCtx, ownerId: string) {
  const works = await ctx.db
    .query('works')
    .withIndex('by_owner', (q) => q.eq('ownerId', ownerId))
    .collect()
  for (const work of works) await deleteWork(ctx, work)
}

async function deleteCreators(ctx: MutationCtx, ownerId: string) {
  const creators = await ctx.db
    .query('creators')
    .withIndex('by_owner', (q) => q.eq('ownerId', ownerId))
    .collect()
  for (const creator of creators) {
    await closeCreatorReports(ctx, creator.id)
    await ctx.db.delete(creator._id)
  }
}

async function forgetInviteLinks(ctx: MutationCtx, userId: string) {
  const used = await ctx.db
    .query('invites')
    .withIndex('by_used', (q) => q.eq('usedBy', userId))
    .collect()
  for (const invite of used) await ctx.db.patch(invite._id, { usedBy: 'gone' })

  const guests = await ctx.db
    .query('creators')
    .withIndex('by_inviter', (q) => q.eq('invitedBy', userId))
    .collect()
  for (const guest of guests) {
    await ctx.db.patch(guest._id, { invitedBy: undefined })
  }
}

async function forgetPayer(ctx: MutationCtx, userId: string) {
  const payments = await ctx.db
    .query('payments')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .take(ROWS_PER_CALL)
  for (const payment of payments) {
    await ctx.db.patch(payment._id, {
      userId: undefined,
      forName: undefined,
      greeting: undefined,
      publicName: undefined,
      giftCode: undefined,
    })
  }
  const memberships = await ctx.db
    .query('memberships')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .collect()
  for (const { _id, subscription, status } of memberships) {
    await ctx.db.patch(_id, { userId: undefined })
    if (subscription && status !== 'ended') {
      await ctx.scheduler.runAfter(0, internal.membership.stopSubscription, {
        subscription,
      })
    }
  }
  return payments.length
}

const personalRows = async (ctx: MutationCtx, userId: string) =>
  (
    await Promise.all([
      ctx.db
        .query('events')
        .withIndex('by_user', (q) => q.eq('userId', userId))
        .take(ROWS_PER_CALL),
      ctx.db
        .query('views')
        .withIndex('by_user_creator', (q) => q.eq('userId', userId))
        .take(ROWS_PER_CALL),
      ctx.db
        .query('likes')
        .withIndex('by_user', (q) => q.eq('userId', userId))
        .take(ROWS_PER_CALL),
      ctx.db
        .query('reports')
        .withIndex('by_reporter_work', (q) => q.eq('reporterId', userId))
        .take(ROWS_PER_CALL),
      ctx.db
        .query('invites')
        .withIndex('by_creator', (q) => q.eq('createdBy', userId))
        .take(ROWS_PER_CALL),
      ctx.db
        .query('interests')
        .withIndex('by_user', (q) => q.eq('userId', userId))
        .collect(),
      ctx.db
        .query('membershipInterest')
        .withIndex('by_user', (q) => q.eq('userId', userId))
        .collect(),
      ctx.db
        .query('people')
        .withIndex('by_user', (q) => q.eq('userId', userId))
        .collect(),
    ])
  ).flat()

export const deleteEverything = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx)
    await deleteWorks(ctx, userId)
    await deleteCreators(ctx, userId)
    await forgetInviteLinks(ctx, userId)
    const payments = await forgetPayer(ctx, userId)
    const rows = await personalRows(ctx, userId)
    for (const row of rows) await ctx.db.delete(row._id)
    return { finished: rows.length + payments === 0 }
  },
})

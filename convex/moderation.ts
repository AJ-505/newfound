import { ConvexError, v } from 'convex/values'
import { internalMutation, internalQuery, mutation } from './_generated/server'
import type { MutationCtx } from './_generated/server'
import { requireUserId } from './lib'
import { reportReason } from './schema'

async function findWork(ctx: MutationCtx, workId: string) {
  const work = await ctx.db
    .query('works')
    .withIndex('by_app_id', (q) => q.eq('id', workId))
    .unique()
  if (!work) throw new ConvexError('That work was not found')
  return work
}

export async function closeReports(ctx: MutationCtx, workId: string) {
  const reports = await ctx.db
    .query('reports')
    .withIndex('by_work', (q) => q.eq('workId', workId))
    .collect()
  const open = reports.filter((report) => report.closedAt === undefined)
  for (const report of open) {
    await ctx.db.patch(report._id, { closedAt: Date.now() })
  }
  return open.length
}

export const report = mutation({
  args: { workId: v.string(), reason: reportReason },
  handler: async (ctx, { workId, reason }) => {
    const reporterId = await requireUserId(ctx)
    const work = await findWork(ctx, workId)
    const existing = await ctx.db
      .query('reports')
      .withIndex('by_reporter_work', (q) =>
        q.eq('reporterId', reporterId).eq('workId', workId),
      )
      .first()
    if (existing) return { saved: false }
    await ctx.db.insert('reports', {
      reporterId,
      workId,
      creatorId: work.creatorId,
      reason,
      createdAt: Date.now(),
    })
    return { saved: true }
  },
})

export const openReports = internalQuery({
  args: {},
  handler: async (ctx) => {
    const reports = await ctx.db
      .query('reports')
      .withIndex('by_closed', (q) => q.eq('closedAt', undefined))
      .take(200)
    return await Promise.all(
      reports.map(async ({ workId, reason, createdAt }) => {
        const work = await ctx.db
          .query('works')
          .withIndex('by_app_id', (q) => q.eq('id', workId))
          .unique()
        return {
          workId,
          title: work?.title ?? 'Removed by its creator',
          hidden: work?.hiddenAt !== undefined,
          reason,
          reportedAt: new Date(createdAt).toISOString(),
        }
      }),
    )
  },
})

export const hideWork = internalMutation({
  args: { workId: v.string() },
  handler: async (ctx, { workId }) => {
    const work = await findWork(ctx, workId)
    await ctx.db.patch(work._id, { hiddenAt: Date.now() })
    return { closedReports: await closeReports(ctx, workId) }
  },
})

export const keepWork = internalMutation({
  args: { workId: v.string() },
  handler: async (ctx, { workId }) => {
    const work = await findWork(ctx, workId)
    await ctx.db.patch(work._id, { hiddenAt: undefined })
    return { closedReports: await closeReports(ctx, workId) }
  },
})

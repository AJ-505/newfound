import { ConvexError, v } from 'convex/values'
import { internalMutation, internalQuery, mutation } from './_generated/server'
import type { MutationCtx, QueryCtx } from './_generated/server'
import type { Doc } from './_generated/dataModel'
import { requireUserId } from './lib'
import { reportReason } from './schema'

const workById = (ctx: QueryCtx | MutationCtx, workId: string) =>
  ctx.db
    .query('works')
    .withIndex('by_app_id', (q) => q.eq('id', workId))
    .unique()

const creatorById = (ctx: QueryCtx | MutationCtx, creatorId: string) =>
  ctx.db
    .query('creators')
    .withIndex('by_app_id', (q) => q.eq('id', creatorId))
    .unique()

async function requireWork(ctx: MutationCtx, workId: string) {
  const work = await workById(ctx, workId)
  if (!work) throw new ConvexError('That work was not found')
  return work
}

async function requireListedCreator(ctx: MutationCtx, creatorId: string) {
  const creator = await creatorById(ctx, creatorId)
  if (!creator) throw new ConvexError('That creator was not found')
  return creator
}

async function saveReport(
  ctx: MutationCtx,
  report: Pick<Doc<'reports'>, 'workId' | 'creatorId' | 'reason'>,
) {
  const reporterId = await requireUserId(ctx)
  const earlier = await ctx.db
    .query('reports')
    .withIndex('by_reporter_work', (q) =>
      q.eq('reporterId', reporterId).eq('workId', report.workId),
    )
    .collect()
  if (earlier.some((known) => known.creatorId === report.creatorId)) {
    return { saved: false }
  }
  await ctx.db.insert('reports', {
    ...report,
    reporterId,
    createdAt: Date.now(),
  })
  return { saved: true }
}

async function closeAll(ctx: MutationCtx, reports: readonly Doc<'reports'>[]) {
  const open = reports.filter((report) => report.closedAt === undefined)
  for (const report of open) {
    await ctx.db.patch(report._id, { closedAt: Date.now() })
  }
  return { closedReports: open.length }
}

export const closeWorkReports = async (ctx: MutationCtx, workId: string) =>
  closeAll(
    ctx,
    await ctx.db
      .query('reports')
      .withIndex('by_work', (q) => q.eq('workId', workId))
      .collect(),
  )

export const closeCreatorReports = async (
  ctx: MutationCtx,
  creatorId: string,
) =>
  closeAll(
    ctx,
    await ctx.db
      .query('reports')
      .withIndex('by_creator_work', (q) =>
        q.eq('creatorId', creatorId).eq('workId', undefined),
      )
      .collect(),
  )

export const report = mutation({
  args: { workId: v.string(), reason: reportReason },
  handler: async (ctx, { workId, reason }) => {
    const { creatorId } = await requireWork(ctx, workId)
    return await saveReport(ctx, { workId, creatorId, reason })
  },
})

export const reportCreator = mutation({
  args: { creatorId: v.string(), reason: reportReason },
  handler: async (ctx, { creatorId, reason }) => {
    await requireListedCreator(ctx, creatorId)
    return await saveReport(ctx, { creatorId, reason })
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
      reports.map(async ({ workId, creatorId, reason, createdAt }) => {
        const work = workId ? await workById(ctx, workId) : null
        const creator = await creatorById(ctx, creatorId)
        const target = workId ? work : creator
        return {
          about: workId ? 'work' : 'creator',
          workId: workId ?? null,
          title: work?.title ?? null,
          creatorId,
          creator: creator?.name ?? null,
          hidden: target?.hiddenAt !== undefined,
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
    const work = await requireWork(ctx, workId)
    await ctx.db.patch(work._id, { hiddenAt: Date.now() })
    return await closeWorkReports(ctx, workId)
  },
})

export const keepWork = internalMutation({
  args: { workId: v.string() },
  handler: async (ctx, { workId }) => {
    const work = await requireWork(ctx, workId)
    await ctx.db.patch(work._id, { hiddenAt: undefined })
    return await closeWorkReports(ctx, workId)
  },
})

export const hideCreator = internalMutation({
  args: { creatorId: v.string() },
  handler: async (ctx, { creatorId }) => {
    const creator = await requireListedCreator(ctx, creatorId)
    await ctx.db.patch(creator._id, { hiddenAt: Date.now() })
    return await closeCreatorReports(ctx, creatorId)
  },
})

export const keepCreator = internalMutation({
  args: { creatorId: v.string() },
  handler: async (ctx, { creatorId }) => {
    const creator = await requireListedCreator(ctx, creatorId)
    await ctx.db.patch(creator._id, { hiddenAt: undefined })
    return await closeCreatorReports(ctx, creatorId)
  },
})

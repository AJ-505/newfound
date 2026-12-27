import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { GIFT_RULES } from './giftRules'
import { requireUserId } from './lib'
import { giftLedgerMode } from './provider'

const EMPTY_WALL = { count: 0, first: null, recent: [] }

export const recent = query({
  args: { creatorId: v.string() },
  handler: async (ctx, { creatorId }) => {
    const mode = giftLedgerMode()
    if (!mode) return EMPTY_WALL
    const creator = await ctx.db
      .query('creators')
      .withIndex('by_app_id', (q) => q.eq('id', creatorId))
      .unique()
    if (!creator || creator.hiddenAt !== undefined) return EMPTY_WALL
    const rows = await ctx.db
      .query('payments')
      .withIndex('by_creator', (q) => q.eq('creatorId', creatorId))
      .order('desc')
      .collect()
    const visible = rows.filter(
      (row) =>
        row.mode === mode &&
        row.status === 'paid' &&
        (row.kind === 'tip' || row.kind === 'personal'),
    )
    const entry = (row: (typeof visible)[number]) => ({
      name: row.publicName ?? null,
      kind: row.kind as 'tip' | 'personal',
      at: row.paidAt ?? row.createdAt,
    })
    const oldest = visible[visible.length - 1]
    return {
      count: visible.length,
      first: oldest ? entry(oldest) : null,
      recent: visible.slice(0, GIFT_RULES.wallRecentCount).map(entry),
    }
  },
})

export const withdrawName = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx)
    const rows = await ctx.db
      .query('payments')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .collect()
    let cleared = 0
    for (const row of rows) {
      if (row.publicName === undefined) continue
      await ctx.db.patch(row._id, { publicName: undefined })
      cleared += 1
    }
    return { cleared }
  },
})

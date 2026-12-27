import { paginationOptsValidator } from 'convex/server'
import { ConvexError, v } from 'convex/values'
import { internalMutation, mutation, query } from './_generated/server'
import { currentUserId, requireUserId } from './lib'

const listedItem = v.object({
  rank: v.number(),
  name: v.string(),
  artForm: v.string(),
  subGenre: v.string(),
  country: v.string(),
  city: v.string(),
  profileUrl: v.string(),
  otherUrls: v.array(v.string()),
  why: v.string(),
})

const publicOf = <T extends Record<string, unknown>>(doc: T) => ({
  id: doc.id as string,
  name: doc.name as string,
  artForm: doc.artForm as string,
  subGenre: doc.subGenre as string,
  country: doc.country as string,
  city: doc.city as string,
  profileUrl: doc.profileUrl as string,
  otherUrls: doc.otherUrls as string[],
  why: doc.why as string,
})

const searchTextOf = (item: {
  name: string
  artForm: string
  subGenre: string
  country: string
  city: string
}) =>
  [item.name, item.artForm, item.subGenre, item.country, item.city]
    .join(' ')
    .toLowerCase()

export const importBatch = internalMutation({
  args: { items: v.array(listedItem), startAt: v.number() },
  handler: async (ctx, { items, startAt }) => {
    let inserted = 0
    let updated = 0
    let skipped = 0
    let offset = 0
    for (const item of items) {
      const profile = item.profileUrl.trim()
      const name = item.name.trim()
      if (!/^https?:\/\//.test(profile) || !name) {
        skipped += 1
        continue
      }
      const nameKey = name.toLowerCase()
      const existing = await ctx.db
        .query('listedCreators')
        .withIndex('by_name_key', (q) => q.eq('nameKey', nameKey))
        .first()
      if (existing) {
        if (item.rank < existing.rank) {
          await ctx.db.patch(existing._id, {
            rank: Number.isFinite(item.rank) ? item.rank : existing.rank,
          })
          updated += 1
        } else {
          skipped += 1
        }
        continue
      }
      const clean = {
        name: name.slice(0, 120),
        artForm: item.artForm.trim().toLowerCase().slice(0, 40) || 'other',
        subGenre: item.subGenre.trim().slice(0, 80),
        country: item.country.trim().slice(0, 80),
        city: item.city.trim().slice(0, 80),
        profileUrl: profile.slice(0, 500),
        otherUrls: item.otherUrls
          .map((url) => url.trim())
          .filter((url) => /^https?:\/\//.test(url))
          .slice(0, 6)
          .map((url) => url.slice(0, 500)),
        why: item.why.trim().slice(0, 220) || 'Found on the web.',
      }
      await ctx.db.insert('listedCreators', {
        id: crypto.randomUUID(),
        ...clean,
        nameKey,
        rank: Number.isFinite(item.rank) ? item.rank : 9,
        searchText: searchTextOf(clean),
        status: 'listed',
        createdAt: startAt + offset,
      })
      offset += 1
      inserted += 1
    }
    return { inserted, updated, skipped }
  },
})

export const shelf = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, { paginationOpts }) => {
    const result = await ctx.db
      .query('listedCreators')
      .withIndex('by_status_rank', (q) => q.eq('status', 'listed'))
      .order('asc')
      .paginate(paginationOpts)
    return { ...result, page: result.page.map(publicOf) }
  },
})

export const get = query({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const row = await ctx.db
      .query('listedCreators')
      .withIndex('by_app_id', (q) => q.eq('id', id))
      .unique()
    if (!row || row.status !== 'listed') return null
    return publicOf(row)
  },
})

export const search = query({
  args: { term: v.string() },
  handler: async (ctx, { term }) => {
    const clean = term.trim().toLowerCase().slice(0, 80)
    if (clean.length < 2) return []
    const rows = await ctx.db
      .query('listedCreators')
      .withSearchIndex('search_text', (q) => q.search('searchText', clean))
      .take(20)
    return rows
      .filter((row) => row.status === 'listed')
      .slice(0, 12)
      .map(publicOf)
  },
})

export const claim = mutation({
  args: { listedId: v.string() },
  handler: async (ctx, { listedId }) => {
    const userId = await requireUserId(ctx)
    const row = await ctx.db
      .query('listedCreators')
      .withIndex('by_app_id', (q) => q.eq('id', listedId))
      .unique()
    if (!row || row.status !== 'listed') {
      throw new ConvexError('This page is not open')
    }
    const open = await ctx.db
      .query('claimRequests')
      .withIndex('by_listed', (q) => q.eq('listedId', listedId))
      .collect()
    const existing = open.find(
      (request) => request.userId === userId && request.status === 'open',
    )
    if (existing) return { sent: true, repeated: true }
    await ctx.db.insert('claimRequests', {
      listedId,
      userId,
      status: 'open',
      createdAt: Date.now(),
    })
    return { sent: true, repeated: false }
  },
})

export const claimStatus = query({
  args: { listedId: v.string() },
  handler: async (ctx, { listedId }) => {
    const userId = await currentUserId(ctx)
    if (!userId) return null
    const rows = await ctx.db
      .query('claimRequests')
      .withIndex('by_listed', (q) => q.eq('listedId', listedId))
      .collect()
    return rows.some((row) => row.userId === userId && row.status === 'open')
  },
})

export const requestRemoval = mutation({
  args: { listedId: v.string() },
  handler: async (ctx, { listedId }) => {
    const row = await ctx.db
      .query('listedCreators')
      .withIndex('by_app_id', (q) => q.eq('id', listedId))
      .unique()
    if (!row) return { removed: false }
    if (row.status === 'listed') {
      await ctx.db.patch(row._id, { status: 'hidden', hiddenAt: Date.now() })
    }
    return { removed: true }
  },
})

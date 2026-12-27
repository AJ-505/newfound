import { v } from 'convex/values'
import { query } from './_generated/server'
import type { QueryCtx } from './_generated/server'
import { presentWork } from './media'

const visibleCreator = async (ctx: QueryCtx, id: string) => {
  const creator = await ctx.db
    .query('creators')
    .withIndex('by_app_id', (q) => q.eq('id', id))
    .unique()
  return creator && creator.hiddenAt === undefined ? creator : null
}

export const creator = query({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const creator = await visibleCreator(ctx, id)
    if (!creator) return null
    const works = await ctx.db
      .query('works')
      .withIndex('by_creator', (q) => q.eq('creatorId', creator.id))
      .collect()
    const visible = works.filter((work) => work.hiddenAt === undefined)
    const first = visible[0]
    const image = first ? await presentWork(ctx, first) : null
    return {
      id: creator.id,
      name: creator.name,
      place: creator.place,
      medium: creator.medium,
      genre: creator.genre,
      about: creator.about,
      image: image?.image ?? null,
      width: image?.width ?? null,
      height: image?.height ?? null,
    }
  },
})

export const work = query({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const work = await ctx.db
      .query('works')
      .withIndex('by_app_id', (q) => q.eq('id', id))
      .unique()
    if (!work || work.hiddenAt !== undefined) return null
    const creator = await visibleCreator(ctx, work.creatorId)
    if (!creator) return null
    const presented = await presentWork(ctx, work)
    return {
      id: work.id,
      title: work.title,
      kind: work.kind,
      image: presented.image,
      width: presented.width,
      height: presented.height,
      creatorId: creator.id,
      creatorName: creator.name,
      place: creator.place,
    }
  },
})

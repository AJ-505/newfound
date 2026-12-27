import { paginationOptsValidator } from 'convex/server'
import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import {
  action,
  internalMutation,
  internalQuery,
  mutation,
  query,
} from './_generated/server'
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

const DAY = 24 * 60 * 60 * 1000
const FEED_LIMIT = 15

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
  videos: (doc.videos as { id: string; title: string }[] | undefined) ?? [],
  videosFetchedAt: (doc.videosFetchedAt as number | undefined) ?? null,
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

const YOUTUBE_HOST = /^(?:www\.|m\.|music\.)?youtube\.com$/i
const CHANNEL_ID = /UC[A-Za-z0-9_-]{10,}/

function youtubeUrl(urls: readonly string[]) {
  for (const url of urls) {
    try {
      const parsed = new URL(url)
      if (YOUTUBE_HOST.test(parsed.hostname)) return url
    } catch {
      continue
    }
  }
  return null
}

function channelIdFromLink(url: string) {
  try {
    const parsed = new URL(url)
    const match = /^\/channel\/(UC[A-Za-z0-9_-]{10,})/.exec(parsed.pathname)
    if (match && CHANNEL_ID.test(match[1] ?? '')) return match[1] ?? null
  } catch {
    return null
  }
  return null
}

async function resolveChannelId(url: string) {
  const direct = channelIdFromLink(url)
  if (direct) return direct
  const response = await fetch(url, {
    headers: {
      'user-agent':
        'Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36',
      'accept-language': 'en-US,en;q=0.8',
      cookie: 'CONSENT=YES+cb',
    },
  })
  if (!response.ok) return null
  const html = await response.text()
  const patterns = [
    /"channelId":"(UC[A-Za-z0-9_-]{10,})"/,
    /<meta itemprop="identifier" content="(UC[A-Za-z0-9_-]{10,})"/,
    /<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[A-Za-z0-9_-]{10,})"/,
  ]
  for (const pattern of patterns) {
    const match = pattern.exec(html)
    if (match && match[1]) return match[1]
  }
  return null
}

function decodeXml(text: string) {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(\d+);/g, (_, code: string) =>
      String.fromCodePoint(Number(code)),
    )
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) =>
      String.fromCodePoint(Number.parseInt(code, 16)),
    )
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

function parseFeed(xml: string) {
  const videos: { id: string; title: string }[] = []
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) ?? []
  for (const entry of entries) {
    const idMatch = /<yt:videoId>([^<]+)<\/yt:videoId>/.exec(entry)
    const titleMatch = /<title>([\s\S]*?)<\/title>/.exec(entry)
    const id = idMatch?.[1]?.trim() ?? ''
    if (!/^[A-Za-z0-9_-]{11}$/.test(id)) continue
    const title = decodeXml(titleMatch?.[1] ?? '').slice(0, 140) || 'Video'
    videos.push({ id, title })
    if (videos.length >= FEED_LIMIT) break
  }
  return videos
}

export const videoSource = internalQuery({
  args: { listedId: v.string() },
  handler: async (ctx, { listedId }) => {
    const row = await ctx.db
      .query('listedCreators')
      .withIndex('by_app_id', (q) => q.eq('id', listedId))
      .unique()
    if (!row || row.status !== 'listed') return null
    return {
      profileUrl: row.profileUrl,
      otherUrls: row.otherUrls,
      videos: row.videos ?? [],
      videosFetchedAt: row.videosFetchedAt ?? null,
      youtubeChannelId: row.youtubeChannelId ?? null,
    }
  },
})

export const saveVideos = internalMutation({
  args: {
    listedId: v.string(),
    channelId: v.union(v.string(), v.null()),
    videos: v.array(v.object({ id: v.string(), title: v.string() })),
    fetchedAt: v.number(),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query('listedCreators')
      .withIndex('by_app_id', (q) => q.eq('id', args.listedId))
      .unique()
    if (!row) return
    await ctx.db.patch(row._id, {
      youtubeChannelId: args.channelId ?? undefined,
      videos: args.videos,
      videosFetchedAt: args.fetchedAt,
    })
  },
})

export const videos = action({
  args: { listedId: v.string() },
  handler: async (
    ctx,
    { listedId },
  ): Promise<{ id: string; title: string }[]> => {
    const source = await ctx.runQuery(internal.listed.videoSource, { listedId })
    if (!source) return []
    const now = Date.now()
    if (source.videosFetchedAt !== null && now - source.videosFetchedAt < DAY) {
      return source.videos
    }
    const url = youtubeUrl([source.profileUrl, ...source.otherUrls])
    if (!url) {
      await ctx.runMutation(internal.listed.saveVideos, {
        listedId,
        channelId: null,
        videos: [],
        fetchedAt: now,
      })
      return []
    }
    try {
      const channelId = source.youtubeChannelId ?? (await resolveChannelId(url))
      if (!channelId) {
        await ctx.runMutation(internal.listed.saveVideos, {
          listedId,
          channelId: null,
          videos: [],
          fetchedAt: now,
        })
        return []
      }
      const feed = await fetch(
        `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
        { headers: { 'accept-language': 'en-US,en;q=0.8' } },
      )
      if (!feed.ok) return source.videos
      const parsed = parseFeed(await feed.text())
      await ctx.runMutation(internal.listed.saveVideos, {
        listedId,
        channelId,
        videos: parsed,
        fetchedAt: now,
      })
      return parsed
    } catch (error) {
      console.error('youtube feed failed', listedId)
      void error
      return source.videos
    }
  },
})

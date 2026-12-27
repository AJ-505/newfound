import { convexTest } from 'convex-test'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { api, internal } from './_generated/api'
import schema from './schema'

const modules = import.meta.glob(['./**/*.ts', '!./**/*.test.ts'])

const item = (name: string, rank = 5, url = `https://example.com/${name}`) => ({
  rank,
  name,
  artForm: 'music',
  subGenre: 'Afrobeats',
  country: 'Nigeria',
  city: 'Lagos',
  profileUrl: url,
  otherUrls: ['https://youtube.com/@someone'],
  why: 'Praise from OkayAfrica.',
})

beforeEach(() => {
  vi.stubEnv('PAYSTACK_SECRET_KEY', 'sk_test_only_for_this_test')
})
afterEach(() => {
  vi.unstubAllEnvs()
})

describe('found on the web', () => {
  test('importBatch dedupes by name and keeps public fields only', async () => {
    const t = convexTest(schema, modules)
    const first = await t.mutation(internal.listed.importBatch, {
      items: [item('Burna Boy', 0), item('Ada New', 2), item('ada new', 1)],
      startAt: 100,
    })
    expect(first.inserted).toBe(2)
    expect(first.skipped).toBe(0)
    expect(first.updated).toBe(1)
    const rows = await t.run((ctx) => ctx.db.query('listedCreators').collect())
    expect(rows).toHaveLength(2)
    for (const row of rows) {
      expect(row).not.toHaveProperty('followers')
      expect(row).not.toHaveProperty('public_business_contact')
      expect(row).not.toHaveProperty('notes')
    }
  })

  test('shelf lists 20 at a time and puts rank 0 first', async () => {
    const t = convexTest(schema, modules)
    const items = Array.from({ length: 25 }, (_, index) =>
      item(`Artist ${index}`, index === 24 ? 0 : 4),
    )
    await t.mutation(internal.listed.importBatch, { items, startAt: 1 })
    const page = await t.query(api.listed.shelf, {
      paginationOpts: { numItems: 20, cursor: null },
    })
    expect(page.page).toHaveLength(20)
    expect(page.page[0]?.name).toBe('Artist 24')
    expect(page.isDone).toBe(false)
    const next = await t.query(api.listed.shelf, {
      paginationOpts: { numItems: 20, cursor: page.continueCursor },
    })
    expect(next.page).toHaveLength(5)
    expect(JSON.stringify(page)).not.toContain('rank')
    expect(JSON.stringify(page)).not.toContain('searchText')
  })

  test('search finds a listed name', async () => {
    const t = convexTest(schema, modules)
    await t.mutation(internal.listed.importBatch, {
      items: [item('Burna Boy', 0), item('Other Artist', 4)],
      startAt: 1,
    })
    const hits = await t.query(api.listed.search, { term: 'burna' })
    expect(hits.some((hit) => hit.name === 'Burna Boy')).toBe(true)
  })

  test('removal hides the page at once and a claim needs sign in', async () => {
    const t = convexTest(schema, modules)
    await t.mutation(internal.listed.importBatch, {
      items: [item('Ada New', 2)],
      startAt: 1,
    })
    const row = await t.run((ctx) => ctx.db.query('listedCreators').first())
    expect(row).not.toBeNull()
    const id = row?.id ?? ''
    expect(await t.query(api.listed.get, { id })).not.toBeNull()
    await expect(
      t.mutation(api.listed.claim, { listedId: id }),
    ).rejects.toThrow('Sign in required')
    const claimed = await t
      .withIdentity({ subject: 'fan' })
      .mutation(api.listed.claim, { listedId: id })
    expect(claimed.sent).toBe(true)
    expect(
      await t
        .withIdentity({ subject: 'fan' })
        .query(api.listed.claimStatus, { listedId: id }),
    ).toBe(true)
    await t.mutation(api.listed.requestRemoval, { listedId: id })
    expect(await t.query(api.listed.get, { id })).toBeNull()
    const page = await t.query(api.listed.shelf, {
      paginationOpts: { numItems: 20, cursor: null },
    })
    expect(page.page).toHaveLength(0)
  })
})

import { convexTest } from 'convex-test'
import type { TestConvex } from 'convex-test'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { api } from './_generated/api'
import schema from './schema'

const modules = import.meta.glob(['./**/*.ts', '!./**/*.test.ts'])
const SECRET = 'ctxt_test_key'
type Tester = TestConvex<typeof schema>

const payer = { subject: 'maker', email: 'maker@example.com' }

const fillOk = (credits = 5) =>
  Response.json(
    {
      json: {
        success: true,
        data: {
          name: 'Ada Test',
          bio: 'Painter in Enugu who works with ink.',
          city: 'Enugu',
          art_form: 'paintings',
          genre: 'abstract',
          language: 'Igbo',
          links: [{ url: 'https://instagram.com/adatest', label: 'Instagram' }],
        },
      },
      key_metadata: { credits_consumed: credits },
    },
    { status: 200 },
  )

const budget = (t: Tester) =>
  t.run(async (ctx) => (await ctx.db.query('contextBudget').first()) ?? null)

beforeEach(() => {
  vi.stubEnv('CONTEXT_DEV_API_KEY', SECRET)
  vi.stubEnv('OWNER_USER_ID', 'owner')
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Context.dev profile fill', () => {
  test('fills fields from a page and caches the result', async () => {
    const t = convexTest(schema, modules)
    const fetchMock = vi.fn(async () => fillOk())
    vi.stubGlobal('fetch', fetchMock)
    const result = await t
      .withIdentity(payer)
      .action(api.context.fillFromLink, { url: 'instagram.com/adatest' })
    expect(result.cached).toBe(false)
    expect(result.fields).toMatchObject({
      name: 'Ada Test',
      place: 'Enugu',
      medium: 'paintings',
      genre: 'abstract',
      language: 'Igbo',
    })
    expect(result.fields.links.map((link) => link.url)).toContain(
      'https://instagram.com/adatest',
    )
    const call = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(call[0]).toBe('https://api.context.dev/v1/web/scrape')
    expect((call[1].headers as Record<string, string>).authorization).toBe(
      `Bearer ${SECRET}`,
    )
    expect(String(call[1].body)).toContain('newfound-profile-fill')
    expect(await budget(t)).toMatchObject({ spent: 5, reserved: 0 })

    const again = await t.withIdentity(payer).action(api.context.fillFromLink, {
      url: 'https://instagram.com/adatest?utm_source=x',
    })
    expect(again.cached).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(await budget(t)).toMatchObject({ spent: 5, reserved: 0 })
  })

  test('works without a key and shows a calm message', async () => {
    vi.stubEnv('CONTEXT_DEV_API_KEY', '')
    const t = convexTest(schema, modules)
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await expect(
      t
        .withIdentity(payer)
        .action(api.context.fillFromLink, { url: 'https://example.com/a' }),
    ).rejects.toThrow('Link fill is not open yet. Fill the form by hand.')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(await budget(t)).toBeNull()
  })

  test('rejects bad links and missing sign-in without spending', async () => {
    const t = convexTest(schema, modules)
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await expect(
      t.action(api.context.fillFromLink, { url: 'https://example.com/a' }),
    ).rejects.toThrow('Sign in required')
    await expect(
      t
        .withIdentity(payer)
        .action(api.context.fillFromLink, { url: 'javascript:1' }),
    ).rejects.toThrow('Paste a full public link')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(await budget(t)).toBeNull()
  })

  test('a rate limit releases the reservation and allows a retry', async () => {
    const t = convexTest(schema, modules)
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json(
          { message: 'slow down' },
          { status: 429, headers: { 'retry-after': '7' } },
        ),
      )
      .mockResolvedValueOnce(fillOk())
    vi.stubGlobal('fetch', fetchMock)
    await expect(
      t
        .withIdentity(payer)
        .action(api.context.fillFromLink, { url: 'https://example.com/a' }),
    ).rejects.toThrow('Context.dev is busy. Try again in a minute.')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(await budget(t)).toMatchObject({ spent: 0, reserved: 0 })
    const rows = await t.run((ctx) => ctx.db.query('linkFills').collect())
    expect(rows).toHaveLength(0)
    const retry = await t
      .withIdentity(payer)
      .action(api.context.fillFromLink, { url: 'https://example.com/a' })
    expect(retry.cached).toBe(false)
    expect(await budget(t)).toMatchObject({ spent: 5, reserved: 0 })
  })

  test('maps server errors to a plain message', async () => {
    const t = convexTest(schema, modules)
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({}, { status: 500 })),
    )
    await expect(
      t
        .withIdentity(payer)
        .action(api.context.fillFromLink, { url: 'https://example.com/a' }),
    ).rejects.toThrow('Context.dev did not answer. Try again in a moment.')
    expect(await budget(t)).toMatchObject({ spent: 0, reserved: 0 })
  })

  test('the budget cap stops a fill before it starts', async () => {
    const t = convexTest(schema, modules)
    await t.run((ctx) =>
      ctx.db.insert('contextBudget', {
        spent: 19996,
        reserved: 0,
        updatedAt: 1,
      }),
    )
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await expect(
      t
        .withIdentity(payer)
        .action(api.context.fillFromLink, { url: 'https://example.com/a' }),
    ).rejects.toThrow('The Context.dev credit is used up')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('profile links on creators', () => {
  test('create, update, studio and feed keep clean links', async () => {
    const t = convexTest(schema, modules)
    const maker = t.withIdentity({ subject: 'maker' })
    const { id } = await maker.mutation(api.studio.createCreator, {
      name: 'Link maker',
      place: 'Jos',
      medium: 'music',
      genre: 'highlife',
      mood: 'warm',
      about: 'Test profile only.',
      links: [{ kind: 'site', url: 'https://instagram.com/linkmaker' }],
      declare: true,
    })
    const studio = await maker.query(api.studio.studioData, {})
    expect(studio?.creator?.links).toEqual([
      { kind: 'instagram', url: 'https://instagram.com/linkmaker' },
    ])
    await maker.mutation(api.studio.updateCreator, {
      name: 'Link maker',
      place: 'Jos',
      medium: 'music',
      genre: 'highlife',
      mood: 'warm',
      about: 'Test profile only.',
      links: [],
    })
    const cleared = await maker.query(api.studio.studioData, {})
    expect(cleared?.creator?.links).toEqual([])
    await t.run((ctx) =>
      ctx.db.insert('works', {
        id: 'link-work',
        creatorId: id,
        ownerId: 'maker',
        title: 'First song',
        kind: 'song',
        imageStorageId: undefined,
        declaredOwner: true,
        createdAt: 1,
      }),
    )
    await maker.mutation(api.studio.updateCreator, {
      name: 'Link maker',
      place: 'Jos',
      medium: 'music',
      genre: 'highlife',
      mood: 'warm',
      about: 'Test profile only.',
      links: [
        { kind: 'x', url: 'https://x.com/linkmaker' },
        { kind: 'site', url: 'https://linkmaker.example' },
      ],
    })
    const feed = await t.query(api.discover.feed, {})
    expect(feed.realCreators[0]?.links).toEqual([
      { kind: 'x', url: 'https://x.com/linkmaker' },
      { kind: 'site', url: 'https://linkmaker.example' },
    ])
  })

  test('bad links are rejected', async () => {
    const t = convexTest(schema, modules)
    const maker = t.withIdentity({ subject: 'maker' })
    await expect(
      maker.mutation(api.studio.createCreator, {
        name: 'Bad links',
        place: 'Jos',
        medium: 'music',
        genre: 'highlife',
        mood: 'warm',
        about: 'Test profile only.',
        links: [{ kind: 'site', url: 'javascript:alert(1)' }],
        declare: true,
      }),
    ).rejects.toThrow('Add links that start with https://')
  })
})

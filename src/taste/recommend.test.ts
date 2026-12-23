import { describe, expect, test } from 'vitest'
import { rank } from '../../ranking/rank.mjs'
import { buildCatalogue } from '#/catalogue/catalogue'
import { mergeCreators } from '#/catalogue/merge'
import type { FeedData } from '#/catalogue/merge'
import { NO_INTERESTS } from '#/catalogue/vocabulary'
import { reasonText } from './wording'
import { closeTo } from './recommend'
import type { Taste } from './taste'

const NOW = Date.UTC(2026, 11, 24)

const feed: FeedData = {
  realCreators: [
    {
      id: 'real-new',
      name: 'New Real Creator',
      place: 'Jos',
      medium: 'music',
      genre: 'highlife',
      mood: 'calm',
      language: 'Berom',
      about: 'A newly joined creator.',
      works: [
        {
          id: 'real-new-1',
          title: 'First Recording',
          kind: 'song',
          image: null,
          audio: 'https://example.test/song.mp3',
          video: null,
          width: null,
          height: null,
          seconds: 42,
          focus: '50% 50%',
          tone: '#2a2a2e',
        },
      ],
    },
  ],
  stats: [
    { creatorId: 'damilola', shown: 2, finished: 1, returned: 1 },
    { creatorId: 'real-seen', shown: 3, finished: 2, returned: 1 },
  ],
  responses: [
    {
      accountId: 'account-a',
      creatorId: 'real-seen',
      at: NOW,
      finished: true,
      returned: true,
    },
  ],
  viewer: {
    accountKey: 'account-a',
    likes: [],
    interests: { medium: [], genre: [], mood: [] },
    events: [],
  },
}

describe('real creators join the sample catalogue', () => {
  const entries = mergeCreators(feed)
  const catalogue = buildCatalogue(entries)
  const real = catalogue.creatorById.get('real-new')

  test('real creators are marked creators and samples stay marked samples', () => {
    expect(real).toBeDefined()
    expect(real?.sample).toBe(false)
    expect(real?.shown).toBe(0)
    expect(real?.works[0].kind).toBe('song')
    const sample = catalogue.creatorById.get('damilola')
    expect(sample?.sample).toBe(true)
    expect(sample?.works[0].sample).toBe(true)
    expect(sample?.shown).toBe(66)
  })

  test('a new real creator gets seen on a new visitor page', () => {
    const taste: Taste = { events: [], interests: NO_INTERESTS }
    const page = rank(catalogue.creators, taste, {
      limit: 10,
      seed: 'new visitor',
      now: NOW,
      responses: feed.responses,
    })
    const pick = page.find(({ creator }) => creator.id === 'real-new')
    expect(pick).toBeDefined()
    expect(pick?.lane).toBe('first')
    expect(pick?.reason.text).toContain('New here')
    const all = rank(catalogue.creators, taste, {
      limit: catalogue.creators.length,
      seed: 'new visitor',
      now: NOW,
      responses: feed.responses,
    })
    const full = all.find(({ creator }) => creator.id === 'real-new')
    expect(full).toBeDefined()
    expect(full?.reason.text).toContain('New here')
  })

  test('saved likes and interests reach the reasons', () => {
    const taste: Taste = {
      events: [
        {
          type: 'like',
          creatorId: 'damilola',
          workId: 'damilola-1',
          at: NOW,
        },
      ],
      interests: NO_INTERESTS,
    }
    const picks = closeTo(
      catalogue,
      catalogue.creatorById.get('damilola')!,
      {
        now: NOW,
        seed: 'account-a',
        responses: feed.responses,
      },
      4,
    )
    expect(picks.length).toBeGreaterThan(0)
    for (const creator of picks) {
      const pick = rank(catalogue.creators, taste, {
        limit: catalogue.creators.length,
        seed: 'account-a',
        now: NOW,
        responses: feed.responses,
      }).find(({ creator: item }) => item.id === creator.id)
      expect(pick).toBeDefined()
      expect(reasonText(pick!, taste, catalogue).length).toBeGreaterThan(0)
    }
  })
})

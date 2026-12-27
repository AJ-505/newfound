import { describe, expect, test } from 'vitest'
import { buildCatalogue } from '#/catalogue/catalogue'
import type { CreatorEntry, Work } from '#/catalogue/catalogue'
import { createSearchIndex, search } from './rank'

const FIRST_NAMES = [
  'Damilola',
  'Kelechi',
  'Zainab',
  'Moussa',
  'Achieng',
  'Palesa',
  'Ọbafẹmi',
  'Morẹnikẹ',
  'Kwabena',
  'Adjoa',
  'Binta',
  'Terna',
  'Ekaette',
  'Osaretin',
  'Wairimu',
  'Selam',
  'Sadiq',
  'Amara',
  'Tunde',
  'Ngozi',
  'Chidi',
  'Fatima',
  'Yusuf',
  'Abena',
  'Kofi',
  'Naledi',
  'Thabo',
  'Lerato',
  'Mariam',
  'Amina',
  'Oluwaseun',
  'Chinelo',
]

const LAST_NAMES = [
  'Ṣowunmi',
  'Ụzọma',
  'Dikko',
  'Kanté',
  'Odera',
  'Mokoena',
  'Ladoke',
  'Akinwale',
  'Ofori-Mensah',
  'Tetteh',
  'Cissoko',
  'Iorver',
  'Bassey',
  'Aigbe',
  'Gitau',
  'Desta',
  'Modibbo',
  'Nwosu',
  'Adeyemi',
  'Ezeudu',
  'Okeke',
  'Abubakar',
  'Bello',
  'Mensah',
  'Boateng',
  'Dlamini',
  'Nkosi',
  'Mahlangu',
  'Hassan',
  'Diallo',
  'Ogunleye',
  'Chukwu',
]

const PLACES = [
  'Lagos',
  'Enugu',
  'Kano',
  'Abuja',
  'Port Harcourt',
  'Ibadan',
  'Accra',
  'Kumasi',
  'Nairobi',
  'Mombasa',
  'Johannesburg',
  'Cape Town',
  'Durban',
  'Dakar',
  'Bamako',
  'Addis Ababa',
  'Kigali',
  'Kampala',
  'Dar es Salaam',
  'Lusaka',
]

const MEDIA: ReadonlyArray<CreatorEntry['medium']> = [
  'music',
  'drawings',
  'paintings',
  'photography',
  'film',
  'fashion',
]

const GENRES: Record<CreatorEntry['medium'], readonly string[]> = {
  music: [
    'highlife',
    'afrobeats',
    'amapiano',
    'gospel',
    'juju',
    'fuji',
    'soul',
    'folk',
  ],
  drawings: ['portrait', 'figure', 'ink', 'comic', 'charcoal'],
  paintings: ['portrait', 'abstract', 'landscape', 'daily life'],
  photography: ['street', 'night', 'coast', 'portrait', 'documentary'],
  film: ['drama', 'comedy', 'documentary', 'animation', 'night', 'coast'],
  fashion: ['everyday wear', 'occasion wear', 'beadwork', 'streetwear'],
}

const WORK_WORDS = [
  'Slow',
  'Water',
  'River',
  'Night',
  'Market',
  'Golden',
  'Hour',
  'Street',
  'Light',
  'Rain',
  'Season',
  'Home',
  'Road',
  'Song',
  'Fire',
  'Dust',
  'Morning',
  'Bridge',
  'City',
  'Dream',
  'Sound',
  'Colour',
  'Wind',
  'Door',
]

function pick<T>(items: readonly T[], seed: number): T {
  const value = items[seed % items.length]
  if (value === undefined) throw new Error('empty list')
  return value
}

function buildLargeCatalogue(creatorCount = 1000, worksPerCreator = 4) {
  const entries: CreatorEntry[] = []
  for (let creatorIndex = 0; creatorIndex < creatorCount; creatorIndex += 1) {
    const medium = pick(MEDIA, creatorIndex)
    const place = pick(PLACES, Math.floor(creatorIndex / 3) + creatorIndex)
    const genre = pick(GENRES[medium], Math.floor(creatorIndex / 6))
    const first = pick(FIRST_NAMES, creatorIndex)
    const last = pick(LAST_NAMES, creatorIndex * 13)
    const works: Work[] = []
    for (let workIndex = 0; workIndex < worksPerCreator; workIndex += 1) {
      const a = pick(WORK_WORDS, creatorIndex * 3 + workIndex * 5)
      const b = pick(WORK_WORDS, creatorIndex * 11 + workIndex * 7 + 3)
      const title = `${a} ${b} ${workIndex + 1}`
      const isSong = medium === 'music'
      const isFilm = medium === 'film'
      works.push({
        id: `work-${creatorIndex}-${workIndex}`,
        title,
        width: 800,
        height: isFilm ? 450 : 800,
        focus: '50% 50%',
        tone: '#2a2a2e',
        kind: isSong ? 'song' : isFilm ? 'film' : 'picture',
        audio: isSong ? '/audio/bench.mp3' : undefined,
        video: isFilm ? '/video/bench.mp4' : undefined,
        seconds: isSong ? 30 : undefined,
      })
    }
    entries.push({
      id: `creator-${creatorIndex}`,
      name: `${first} ${last}`,
      place,
      medium,
      genre,
      mood: pick(['warm', 'calm', 'bold', 'restless', 'tender'], creatorIndex),
      language: pick(
        ['Yoruba', 'Igbo', 'Hausa', 'English', 'Swahili', 'Zulu'],
        creatorIndex,
      ),
      about: 'New work from a new African creator.',
      shown: (creatorIndex * 37) % 400,
      finished: (creatorIndex * 11) % 80,
      returned: (creatorIndex * 5) % 40,
      works,
    })
  }
  return buildCatalogue(entries)
}

function measure(
  run: () => unknown,
  iterations: number,
): { average: number; worst: number } {
  run()
  let total = 0
  let worst = 0
  for (let index = 0; index < iterations; index += 1) {
    const started = performance.now()
    run()
    const elapsed = performance.now() - started
    total += elapsed
    if (elapsed > worst) worst = elapsed
  }
  return { average: total / iterations, worst }
}

describe('search benchmark for 5,000 items', () => {
  test('stays well under five milliseconds per query', () => {
    const catalogue = buildLargeCatalogue(1000, 4)
    const itemCount = catalogue.creators.length + catalogue.works.length
    expect(itemCount).toBe(5000)
    const buildStarted = performance.now()
    const index = createSearchIndex(catalogue)
    const buildMs = performance.now() - buildStarted
    expect(index.docs.length).toBeGreaterThanOrEqual(5000)

    const queries = [
      'dami',
      'lagos',
      'afrobeat',
      'highlife',
      'port harcourt',
      'damilola sowunmi',
      'ds',
      'damiloa',
      'lagoss',
      'kellechi',
      'music',
      'film',
      'songs',
      'night',
      'sowunmi',
      'd',
      'da',
      'dam',
    ]

    const rows: Array<{
      query: string
      average: number
      worst: number
      hits: number
    }> = []
    let totalAverage = 0
    let highestAverage = 0
    let highestWorst = 0
    for (const query of queries) {
      const result = measure(() => search(index, query), 40)
      const hits = search(index, query).length
      rows.push({ query, ...result, hits })
      totalAverage += result.average
      if (result.average > highestAverage) highestAverage = result.average
      if (result.worst > highestWorst) highestWorst = result.worst
    }
    const overallAverage = totalAverage / queries.length
    console.log(
      `bench 5000 items: docs=${index.docs.length} build=${buildMs.toFixed(2)}ms avg=${overallAverage.toFixed(3)}ms highestAvg=${highestAverage.toFixed(3)}ms worstSingle=${highestWorst.toFixed(3)}ms`,
    )
    for (const row of rows) {
      console.log(
        `  ${row.query}: avg ${row.average.toFixed(3)} ms, worst ${row.worst.toFixed(3)} ms, hits ${row.hits}`,
      )
    }
    expect(rows.every((row) => row.hits > 0)).toBe(true)
    expect(overallAverage).toBeLessThan(5)
    expect(highestAverage).toBeLessThan(5)
  })

  test('a session of keystrokes stays under the frame budget', () => {
    const catalogue = buildLargeCatalogue(1000, 4)
    const index = createSearchIndex(catalogue)
    const typed = [
      'd',
      'da',
      'dam',
      'dami',
      'damil',
      'damilo',
      'damilol',
      'damilola',
    ]
    let total = 0
    let worst = 0
    for (let round = 0; round < 10; round += 1) {
      const result = measure(() => {
        for (const query of typed) search(index, query)
      }, 1)
      total += result.average
      if (result.worst > worst) worst = result.worst
    }
    const perSession = total / 10
    console.log(
      `bench keystrokes: 8 queries avg ${(perSession / typed.length).toFixed(3)} ms per query, session ${perSession.toFixed(3)} ms`,
    )
    expect(perSession).toBeLessThan(40)
    expect(worst).toBeLessThan(160)
  })

  test('index build is fast enough for one page load', () => {
    const catalogue = buildLargeCatalogue(1000, 4)
    const result = measure(() => createSearchIndex(catalogue), 3)
    console.log(`bench build: avg ${result.average.toFixed(2)} ms`)
    expect(result.average).toBeLessThan(1200)
  })
})

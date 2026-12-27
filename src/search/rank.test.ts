import { describe, expect, test } from 'vitest'
import { buildCatalogue } from '#/catalogue/catalogue'
import type { CreatorEntry, Work } from '#/catalogue/catalogue'
import { mergeCreators } from '#/catalogue/merge'
import { describePlace, foldQuery } from './knowledge'
import {
  artformFacets,
  createSearchIndex,
  groupResults,
  isFacetResult,
  membersOfFacet,
  search,
} from './rank'
import type {
  FacetResult,
  SearchOptions,
  SearchResult,
  SearchResultKind,
} from './rank'

const catalogue = buildCatalogue(mergeCreators(null))
const index = createSearchIndex(catalogue)

function find(query: string, options?: SearchOptions): SearchResult[] {
  return search(index, query, options)
}

function top(query: string): SearchResult | undefined {
  return find(query)[0]
}

function topKind(query: string): SearchResultKind | undefined {
  return top(query)?.kind
}

function topCreator(query: string): string | undefined {
  const hit = find(query).find((result) => result.kind === 'creator')
  return hit && hit.kind === 'creator' ? hit.creator.name : undefined
}

function topWork(query: string): string | undefined {
  const hit = find(query).find((result) => result.kind === 'work')
  return hit && hit.kind === 'work' ? hit.work.title : undefined
}

function topFacet(query: string): FacetResult | undefined {
  const hit = find(query).find((result) => isFacetResult(result))
  return hit && isFacetResult(hit) ? hit : undefined
}

function creators(query: string, options?: SearchOptions): string[] {
  return find(query, options).flatMap((result) =>
    result.kind === 'creator' ? [result.creator.name] : [],
  )
}

function works(query: string, options?: SearchOptions): string[] {
  return find(query, options).flatMap((result) =>
    result.kind === 'work' ? [result.work.title] : [],
  )
}

function makeCatalogue(
  entries: ReadonlyArray<{
    id: string
    name: string
    place: string
    medium?: CreatorEntry['medium']
    genre?: string
    mood?: string
    language?: string
    shown?: number
    works?: ReadonlyArray<Partial<Work> & { id: string; title: string }>
  }>,
): ReturnType<typeof buildCatalogue> {
  return buildCatalogue(
    entries.map((item) => ({
      id: item.id,
      name: item.name,
      place: item.place,
      medium: item.medium ?? 'music',
      genre: item.genre ?? 'highlife',
      mood: item.mood ?? 'warm',
      language: item.language,
      about: '',
      shown: item.shown ?? 0,
      finished: 0,
      returned: 0,
      works: (item.works ?? []).map((work) => ({
        id: work.id,
        title: work.title,
        width: work.width ?? 800,
        height: work.height ?? 800,
        focus: work.focus ?? '50% 50%',
        tone: work.tone ?? '#222226',
        image: work.image,
        audio: work.audio,
        video: work.video,
        kind: work.kind,
        seconds: work.seconds,
      })),
    })),
  )
}

describe('folding and diacritics', () => {
  test('folds Yoruba diacritics in a typed query', () => {
    expect(topCreator('damilola sowunmi')).toBe('Damilọla Ṣowunmi')
  })

  test('matches when the query itself has diacritics', () => {
    expect(topCreator('Damilọla')).toBe('Damilọla Ṣowunmi')
  })

  test('folds Igbo dotted vowels', () => {
    expect(topCreator('kelechi uzoma')).toBe('Kelechi Ụzọma')
  })

  test('finds a Hausa name', () => {
    expect(topCreator('zainab dikko')).toBe('Zainab Dikko')
  })

  test('folds French accents in Kante', () => {
    expect(topCreator('moussa kante')).toBe('Moussa Kanté')
  })

  test('folds the Yoruba name Obafemi', () => {
    expect(topCreator('obafemi')).toBe('Ọbafẹmi Ladoke')
  })

  test('folds the Yoruba name Morenike', () => {
    expect(topCreator('morenike')).toBe('Morẹnikẹ Akinwale')
  })

  test('folds the place Abẹokuta', () => {
    expect(creators('abeokuta')).toContain('Bọlaji Ẹgbẹyẹmi')
  })

  test('folds the place Ogbomọṣọ', () => {
    expect(creators('ogbomoso')).toContain('Simisọla Adeoti')
  })

  test('folds the place Oṣogbo', () => {
    expect(creators('osogbo')).toContain('Kẹhinde Lawọyin')
  })

  test('keeps the place Abẹokuta in the city facet', () => {
    expect(topFacet('abeokuta')?.kind).toBe('city')
  })

  test('foldQuery strips marks from a mixed query', () => {
    expect(foldQuery('Damilọla Ẹgbẹ́')).toBe('damilola egbe')
  })
})

describe('local spellings and synonyms', () => {
  test('naija finds Nigeria', () => {
    const facet = topFacet('naija')
    expect(facet?.kind).toBe('country')
    if (facet?.kind === 'country') expect(facet.country).toBe('Nigeria')
  })

  test('9ja finds Nigeria', () => {
    expect(topKind('9ja')).toBe('country')
  })

  test('naij prefix reaches Nigeria', () => {
    const facet = topFacet('naij')
    expect(facet?.kind).toBe('country')
    if (facet?.kind === 'country') expect(facet.country).toBe('Nigeria')
  })

  test('afrobeat finds Afrobeats', () => {
    const facet = topFacet('afrobeat')
    expect(facet?.kind).toBe('genre')
    if (facet?.kind === 'genre') expect(facet.genre).toBe('afrobeats')
  })

  test('afro beats finds Afrobeats', () => {
    const facet = topFacet('afro beats')
    expect(facet?.kind).toBe('genre')
    if (facet?.kind === 'genre') expect(facet.genre).toBe('afrobeats')
  })

  test('high life finds Highlife', () => {
    const facet = topFacet('high life')
    expect(facet?.kind).toBe('genre')
    if (facet?.kind === 'genre') expect(facet.genre).toBe('highlife')
  })

  test('hiphop alias reaches hip hop', () => {
    const local = makeCatalogue([
      {
        id: 'h',
        name: 'Tunde Bello',
        place: 'Lagos',
        genre: 'hip hop',
        works: [{ id: 'h1', title: 'Flow' }],
      },
    ])
    const localIndex = createSearchIndex(local)
    const hit = search(localIndex, 'hiphop')[0]
    expect(hit?.kind).toBe('genre')
    if (hit?.kind === 'genre') expect(hit.genre).toBe('hip hop')
    expect(search(localIndex, 'tunde')[0]?.kind).toBe('creator')
  })

  test('photo finds Photography', () => {
    const facet = topFacet('photo')
    expect(facet?.kind).toBe('artform')
    if (facet?.kind === 'artform') expect(facet.artform).toBe('photography')
  })

  test('photos finds Photography', () => {
    const facet = topFacet('photos')
    expect(facet?.kind).toBe('artform')
    if (facet?.kind === 'artform') expect(facet.artform).toBe('photography')
  })

  test('movie finds Film', () => {
    const facet = topFacet('movie')
    expect(facet?.kind).toBe('artform')
    if (facet?.kind === 'artform') expect(facet.artform).toBe('film')
  })

  test('songs finds Music', () => {
    const facet = topFacet('songs')
    expect(facet?.kind).toBe('artform')
    if (facet?.kind === 'artform') expect(facet.artform).toBe('music')
  })

  test('mzansi finds South Africa', () => {
    const facet = topFacet('mzansi')
    expect(facet?.kind).toBe('country')
    if (facet?.kind === 'country') expect(facet.country).toBe('South Africa')
  })

  test('joburg finds Johannesburg', () => {
    const facet = topFacet('joburg')
    expect(facet?.kind).toBe('city')
    if (facet?.kind === 'city') expect(facet.city).toBe('Johannesburg')
  })

  test('st louis finds Saint-Louis', () => {
    const facet = topFacet('st louis')
    expect(facet?.kind).toBe('city')
    if (facet?.kind === 'city') expect(facet.city).toBe('Saint-Louis')
  })

  test('ph finds Port Harcourt', () => {
    const facet = topFacet('ph')
    expect(facet?.kind).toBe('city')
    if (facet?.kind === 'city') expect(facet.city).toBe('Port Harcourt')
  })

  test('ivory coast finds an Abidjan creator country', () => {
    const local = makeCatalogue([
      {
        id: 'a',
        name: 'Awa Kone',
        place: 'Abidjan',
        works: [{ id: 'a1', title: 'Run' }],
      },
    ])
    const localIndex = createSearchIndex(local)
    const hit = search(localIndex, "côte d'ivoire").find(isFacetResult)
    expect(hit?.kind).toBe('country')
    if (hit?.kind === 'country') expect(hit.country).toBe('Ivory Coast')
    const city = search(localIndex, 'abidjan').find(isFacetResult)
    expect(city?.kind).toBe('city')
  })

  test('describePlace derives country and city aliases', () => {
    const info = describePlace('Port Harcourt')
    expect(info.city).toBe('Port Harcourt')
    expect(info.country).toBe('Nigeria')
    expect(info.cityAliases).toContain('ph')
    expect(info.countryAliases).toContain('naija')
  })
})

describe('names, prefixes, initials and typos', () => {
  test('a prefix ranks the creator first', () => {
    expect(topCreator('dami')).toBe('Damilọla Ṣowunmi')
  })

  test('a creator prefix also finds their work below', () => {
    expect(works('dami')).toContain('Slow Water')
    expect(topKind('dami')).toBe('creator')
  })

  test('a last name finds the creator', () => {
    expect(topCreator('sowunmi')).toBe('Damilọla Ṣowunmi')
  })

  test('initials find a creator', () => {
    expect(topCreator('ds')).toBe('Damilọla Ṣowunmi')
  })

  test('initials find an Igbo name', () => {
    expect(topCreator('ku')).toBe('Kelechi Ụzọma')
  })

  test('a missing letter typo finds the creator', () => {
    expect(topCreator('damiloa')).toBe('Damilọla Ṣowunmi')
  })

  test('a missing letter typo in the last name finds the creator', () => {
    expect(topCreator('damilola sowumi')).toBe('Damilọla Ṣowunmi')
  })

  test('a doubled letter typo finds the creator', () => {
    expect(topCreator('kellechi')).toBe('Kelechi Ụzọma')
  })

  test('a swapped first pair typo finds the creator', () => {
    expect(topCreator('admilola')).toBe('Damilọla Ṣowunmi')
  })

  test('a typo in a style finds Highlife', () => {
    const facet = topFacet('highlfe')
    expect(facet?.kind).toBe('genre')
    if (facet?.kind === 'genre') expect(facet.genre).toBe('highlife')
  })

  test('a typo in a city finds Lagos', () => {
    const facet = topFacet('lagoss')
    expect(facet?.kind).toBe('city')
    if (facet?.kind === 'city') expect(facet.city).toBe('Lagos')
  })

  test('strong matches do not return typo-only rows', () => {
    const local = makeCatalogue([
      {
        id: 'a',
        name: 'Amaka Obi',
        place: 'Lagos',
        works: [{ id: 'a1', title: 'One' }],
      },
      {
        id: 'b',
        name: 'Amada Obi',
        place: 'Lagos',
        works: [{ id: 'b1', title: 'Two' }],
      },
    ])
    const localIndex = createSearchIndex(local)
    const names = search(localIndex, 'amaka').flatMap((result) =>
      result.kind === 'creator' ? [result.creator.name] : [],
    )
    expect(names).toContain('Amaka Obi')
    expect(names).not.toContain('Amada Obi')
  })

  test('joined words find a two-word title', () => {
    expect(topWork('slowwater')).toBe('Slow Water')
  })

  test('joined words find a hyphenated creator name', () => {
    expect(creators('kwabenaofori')).toContain('Kwabena Ofori-Mensah')
  })

  test('a multi-word query needs every word', () => {
    expect(topCreator('lagos highlife')).toBe('Damilọla Ṣowunmi')
  })

  test('an impossible query returns nothing', () => {
    expect(find('zzzz')).toEqual([])
  })

  test('filler words do not break a query', () => {
    expect(topCreator('songs by damilola')).toBe('Damilọla Ṣowunmi')
    expect(works('songs by damilola')).toContain('Slow Water')
  })

  test('a multi-word creator query ranks the creator exact', () => {
    const hit = top('damilola sowunmi')
    expect(hit?.kind).toBe('creator')
    expect(hit?.matchClass).toBe(3)
  })
})

describe('creators, works and facets', () => {
  test('Lagos ranks the city facet first', () => {
    const facet = topFacet('lagos')
    expect(facet?.kind).toBe('city')
    if (facet?.kind === 'city') {
      expect(facet.city).toBe('Lagos')
      expect(facet.country).toBe('Nigeria')
      expect(facet.creators).toHaveLength(4)
      expect(facet.works).toHaveLength(5)
    }
  })

  test('Lagos lists its creators below the city', () => {
    const names = creators('lagos')
    expect(names).toContain('Damilọla Ṣowunmi')
    expect(names).toContain('Ọbafẹmi Ladoke')
  })

  test('Enugu ranks the city and Kelechi', () => {
    expect(topKind('enugu')).toBe('city')
    expect(creators('enugu')).toContain('Kelechi Ụzọma')
  })

  test('Kano ranks the city and Halima', () => {
    expect(topKind('kano')).toBe('city')
    expect(creators('kano')).toContain('Halima Sarki')
  })

  test('Nigeria ranks the country first and lists Nigerian creators', () => {
    const facet = topFacet('nigeria')
    expect(facet?.kind).toBe('country')
    if (facet?.kind === 'country') {
      expect(facet.country).toBe('Nigeria')
      expect(facet.creators.length).toBeGreaterThan(20)
    }
  })

  test('Ghana ranks the country and its two creators', () => {
    const facet = topFacet('ghana')
    expect(facet?.kind).toBe('country')
    if (facet?.kind === 'country') {
      expect(facet.country).toBe('Ghana')
      expect(facet.creators).toHaveLength(2)
      expect(facet.works).toHaveLength(2)
    }
    expect(creators('ghana')).toEqual(
      expect.arrayContaining(['Adjoa Tetteh', 'Kwabena Ofori-Mensah']),
    )
  })

  test('Music ranks the art form first', () => {
    const hit = top('music')
    expect(hit?.kind).toBe('artform')
    if (hit?.kind === 'artform') {
      expect(hit.artform).toBe('music')
      expect(hit.creators).toHaveLength(12)
    }
  })

  test('Film ranks the art form first', () => {
    const hit = top('film')
    expect(hit?.kind).toBe('artform')
    if (hit?.kind === 'artform') {
      expect(hit.artform).toBe('film')
      expect(hit.creators).toHaveLength(3)
    }
  })

  test('Fashion ranks the art form first', () => {
    const hit = top('fashion')
    expect(hit?.kind).toBe('artform')
    if (hit?.kind === 'artform') expect(hit.artform).toBe('fashion')
  })

  test('Photography ranks the art form first', () => {
    const hit = top('photography')
    expect(hit?.kind).toBe('artform')
    if (hit?.kind === 'artform') expect(hit.artform).toBe('photography')
  })

  test('Drawings ranks the art form first', () => {
    const hit = top('drawings')
    expect(hit?.kind).toBe('artform')
    if (hit?.kind === 'artform') expect(hit.artform).toBe('drawings')
  })

  test('Paintings ranks the art form first', () => {
    const hit = top('paintings')
    expect(hit?.kind).toBe('artform')
    if (hit?.kind === 'artform') expect(hit.artform).toBe('paintings')
  })

  test('Amapiano ranks the style first', () => {
    const facet = topFacet('amapiano')
    expect(facet?.kind).toBe('genre')
    if (facet?.kind === 'genre') {
      expect(facet.genre).toBe('amapiano')
      expect(facet.creators).toHaveLength(3)
    }
  })

  test('Portrait is one style across several art forms', () => {
    const facet = topFacet('portrait')
    expect(facet?.kind).toBe('genre')
    if (facet?.kind === 'genre') {
      expect(facet.mediums.length).toBeGreaterThan(1)
      expect(facet.creators.length).toBeGreaterThan(3)
    }
  })

  test('art finds several visual art forms', () => {
    const artforms = find('art')
      .filter((result) => result.kind === 'artform')
      .flatMap((result) => (result.kind === 'artform' ? [result.artform] : []))
    expect(artforms).toEqual(
      expect.arrayContaining(['drawings', 'paintings', 'photography']),
    )
  })

  test('a work title ranks the work first', () => {
    expect(topWork('slow water')).toBe('Slow Water')
  })

  test('a long work title ranks the work first', () => {
    expect(topWork('coal city evening')).toBe('Coal City Evening')
  })

  test('a title with a number ranks the work first', () => {
    expect(topWork('headwrap no 9')).toBe('Headwrap No. 9')
  })

  test('a two-word title shared with a style ranks the work first', () => {
    expect(topKind('night shift')).toBe('work')
    expect(topWork('night shift')).toBe('Night Shift')
  })

  test('a style query includes works in that style', () => {
    expect(works('highlife').length).toBeGreaterThan(0)
  })

  test('a language query finds creators who speak it', () => {
    expect(creators('yoruba')).toEqual(
      expect.arrayContaining(['Damilọla Ṣowunmi', 'Morẹnikẹ Akinwale']),
    )
  })

  test('an about word finds the creator', () => {
    expect(creators('guitar')).toContain('Damilọla Ṣowunmi')
  })
})

describe('scores, grouping and options', () => {
  test('a creator id is stable', () => {
    const hit = top('damilola')
    expect(hit?.kind).toBe('creator')
    expect(hit?.id).toBe('creator:damilola')
  })

  test('a work id is stable', () => {
    const hit = find('slow water').find((result) => result.kind === 'work')
    expect(hit?.id).toBe('work:damilola-1')
  })

  test('facet ids are stable', () => {
    expect(find('music')[0]?.id).toBe('artform:music')
    expect(topFacet('highlife')?.id).toBe('genre:highlife')
    expect(topFacet('lagos')?.id).toBe('city:lagos:nigeria')
    expect(topFacet('nigeria')?.id).toBe('country:nigeria')
  })

  test('matches include highlight ranges', () => {
    const hit = top('dami')
    expect(hit?.ranges[0]).toEqual({ start: 0, end: 4 })
  })

  test('highlight ranges cover both words of a title', () => {
    const hit = find('slow water').find((result) => result.kind === 'work')
    expect(hit?.ranges).toEqual([
      { start: 0, end: 4 },
      { start: 5, end: 10 },
    ])
  })

  test('groups order places before creators for Lagos', () => {
    const groups = groupResults(find('lagos'))
    expect(groups.map((group) => group.key)).toEqual([
      'places',
      'creators',
      'works',
    ])
  })

  test('groups order creators before works for a name prefix', () => {
    const groups = groupResults(find('dami'))
    expect(groups.map((group) => group.key)).toEqual(['creators', 'works'])
    expect(groups[0]?.label).toBe('Creators')
  })

  test('kinds option filters the results', () => {
    const only = find('lagos', { kinds: ['creator'] })
    expect(only.length).toBeGreaterThan(0)
    expect(only.every((result) => result.kind === 'creator')).toBe(true)
  })

  test('limit cuts the result list', () => {
    expect(find('lagos', { limit: 2 })).toHaveLength(2)
    expect(find('lagos', { limit: 0 })).toHaveLength(0)
  })

  test('recent picks reorder equal matches inside a class', () => {
    const local = makeCatalogue([
      {
        id: 'a',
        name: 'Same Name',
        place: 'Lagos',
        works: [{ id: 'a1', title: 'One' }],
      },
      {
        id: 'b',
        name: 'Same Name',
        place: 'Lagos',
        works: [{ id: 'b1', title: 'Two' }],
      },
    ])
    const localIndex = createSearchIndex(local)
    const before = search(localIndex, 'same').flatMap((result) =>
      result.kind === 'creator' ? [result.creator.id] : [],
    )
    const after = search(localIndex, 'same', {
      recent: ['creator:b'],
    }).flatMap((result) =>
      result.kind === 'creator' ? [result.creator.id] : [],
    )
    expect(before[0]).toBe('a')
    expect(after[0]).toBe('b')
  })

  test('membersOfFacet returns every creator and work of the facet', () => {
    const facet = topFacet('ghana')
    expect(facet).toBeDefined()
    if (!facet) return
    const members = membersOfFacet(facet)
    expect(members.filter((result) => result.kind === 'creator')).toHaveLength(
      2,
    )
    expect(members.filter((result) => result.kind === 'work')).toHaveLength(2)
  })

  test('artformFacets lists all six art forms in order', () => {
    const facets = artformFacets(catalogue)
    expect(facets.map((facet) => facet.artform)).toEqual([
      'music',
      'drawings',
      'paintings',
      'photography',
      'film',
      'fashion',
    ])
  })

  test('an empty query returns no results', () => {
    expect(find('   ')).toEqual([])
  })

  test('scores stay deterministic across repeated calls', () => {
    const firstRun = find('lagos').map((result) => result.id)
    const secondRun = find('lagos').map((result) => result.id)
    expect(secondRun).toEqual(firstRun)
  })
})

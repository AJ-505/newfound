import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rank } from './rank.mjs'

const NOW = Date.UTC(2026, 11, 23)
const DAY = 86_400_000
const GENRES = {
  music: ['highlife', 'afrobeats', 'fuji', 'gospel', 'alte'],
  painting: ['portrait', 'landscape', 'abstract'],
  drawing: ['charcoal', 'comic', 'ink'],
  photography: ['street', 'wedding', 'documentary'],
  film: ['short film', 'animation', 'nollywood'],
  fashion: ['adire', 'aso oke', 'streetwear'],
}
const MEDIA = Object.keys(GENRES)
const SPOKEN = ['music', 'film']
const MOODS = ['calm', 'joyful', 'bold', 'sad']
const LANGUAGES = ['Igbo', 'Yoruba', 'Hausa', 'Pidgin']
const PLACES = ['Enugu', 'Lagos', 'Kano', 'Accra', 'Uyo']

function makeRandom(seed) {
  let state = seed
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function makeCreators(count, random) {
  const choose = (values) => values[Math.floor(random() * values.length)]
  return Array.from({ length: count }, (_, index) => {
    const medium = MEDIA[index % MEDIA.length]
    const quality = 0.1 + random() * 0.6
    const shown = index === 0 ? 0 : index % 5 === 0 ? Math.floor(50 + random() * 50) : Math.floor(100 + random() ** 3 * 20_000)
    return {
      id: `c${index}`,
      name: `Creator ${index}`,
      medium,
      genre: choose(GENRES[medium]),
      mood: choose(MOODS),
      language: SPOKEN.includes(medium) ? choose(LANGUAGES) : undefined,
      place: choose(PLACES),
      quality,
      shown,
      finished: Math.floor(shown * quality),
      returned: Math.floor(shown * quality * 0.4),
    }
  })
}

const LISTENERS = {
  calmHighlife: { mood: ['calm'], genre: ['highlife', 'landscape'], medium: ['music'], place: ['Enugu'] },
  boldLagos: { mood: ['bold'], genre: ['afrobeats', 'streetwear'], medium: ['music', 'fashion'], place: ['Lagos'] },
  kanoPictures: { mood: ['calm', 'sad'], genre: ['portrait', 'documentary'], medium: ['painting', 'photography'], place: ['Kano'] },
}

const enjoyment = (loves, creator) =>
  Object.entries(loves).filter(([field, values]) => values.includes(creator[field])).length / 4

const average = (values) => values.reduce((total, value) => total + value, 0) / values.length

function useTheSite(loves, creators, random, count = 40) {
  const events = []
  for (let index = 0; index < count; index += 1) {
    const creator = creators[Math.floor(random() * creators.length)]
    const liked = enjoyment(loves, creator)
    const type = liked >= 0.75 ? 'like' : liked >= 0.5 ? 'finish' : liked === 0 ? 'skip' : 'open'
    events.push({ creatorId: creator.id, type, at: NOW - Math.floor(random() * 20) * DAY })
  }
  return { events }
}

const creators = makeCreators(200, makeRandom(7))
const histories = Object.fromEntries(
  Object.entries(LISTENERS).map(([name, loves], index) => [
    name,
    useTheSite(loves, creators, makeRandom(100 + index)),
  ]),
)
const newListener = { events: [] }
const everyone = { ...histories, newListener }
const event = (creatorId, type, daysAgo = 0) => ({ creatorId, type, at: NOW - daysAgo * DAY })
const ids = (page) => page.map(({ creator }) => creator.id)
const calmHighlifeCreator = { ...creators[0], id: 'ada', name: 'Ada', genre: 'highlife', mood: 'calm', place: 'Enugu', language: 'Igbo' }

const didFinish = (creator, random) => {
  const finished = random() < creator.quality
  return { creatorId: creator.id, finished, returned: finished && random() < 0.4 }
}

function realPublic(pool, random, people = 300, seen = 20) {
  return Array.from({ length: people }, (_, person) =>
    Array.from({ length: seen }, () => ({
      accountId: `real ${person}`,
      at: NOW - Math.floor(random() * 30) * DAY,
      ...didFinish(pool[Math.floor(random() * pool.length)], random),
    })),
  ).flat()
}

function falseAccounts(target, pool, random, { others, days }, people = 300) {
  return Array.from({ length: people }, (_, person) => {
    const cover = Array.from({ length: others }, () => pool[Math.floor(random() * pool.length)])
    const at = NOW - (person % days) * DAY
    return [target, ...cover].map(({ id }) => ({
      accountId: `false ${person}`,
      creatorId: id,
      finished: true,
      returned: true,
      at,
    }))
  }).flat()
}

function addResponses(pool, responses) {
  const total = (id, field) => responses.filter((row) => row.creatorId === id && row[field]).length
  return pool.map((creator) => ({
    ...creator,
    shown: creator.shown + responses.filter(({ creatorId }) => creatorId === creator.id).length,
    finished: creator.finished + total(creator.id, 'finished'),
    returned: creator.returned + total(creator.id, 'returned'),
  }))
}

function longestRun(page, field) {
  let longest = 0
  let run = 0
  page.forEach(({ creator }, index) => {
    run = index > 0 && page[index - 1].creator[field] === creator[field] ? run + 1 : 1
    longest = Math.max(longest, run)
  })
  return longest
}

test('relevance is at least 1.5 times better than random order', (context) => {
  const gaps = []
  for (const [name, loves] of Object.entries(LISTENERS)) {
    const met = new Set(histories[name].events.map(({ creatorId }) => creatorId))
    const unseen = creators.filter(({ id }) => !met.has(id))
    const page = rank(creators, histories[name], { now: NOW, seed: name })
    const all = average(page.map(({ creator }) => enjoyment(loves, creator)))
    const matched = average(
      page.filter(({ lane }) => lane === 'match').map(({ creator }) => enjoyment(loves, creator)),
    )
    const random = average(unseen.map((creator) => enjoyment(loves, creator)))
    context.diagnostic(
      `${name}: random ${random.toFixed(3)}, full page ${all.toFixed(3)}, match places ${matched.toFixed(3)}`,
    )
    assert.ok(all >= random * 1.5)
    assert.ok(matched > all)
    gaps.push(matched - all)
  }
  context.diagnostic(`match places minus full page: ${average(gaps).toFixed(3)}`)
  assert.ok(average(gaps) > 0)
})

test('relevance is at least 1.5 times better than random order in 8 other worlds', (context) => {
  const results = [7, 11, 23, 42, 77, 101, 2026, 555].flatMap((world) => {
    const pool = makeCreators(200, makeRandom(world))
    const responses = realPublic(pool, makeRandom(world + 1))
    const withPublic = addResponses(pool, responses)
    return Object.entries(LISTENERS).map(([name, loves], index) => {
      const history = useTheSite(loves, pool, makeRandom(100 + index + world))
      const met = new Set(history.events.map(({ creatorId }) => creatorId))
      const enjoyed = (list) => average(list.map((creator) => enjoyment(loves, creator)))
      const people = (page) => page.map(({ creator }) => creator)
      const page = rank(pool, history, { now: NOW, seed: name })
      const random = enjoyed(pool.filter(({ id }) => !met.has(id)))
      return {
        counts: enjoyed(people(page)) / random,
        accounts: enjoyed(people(rank(withPublic, history, { now: NOW, seed: name, responses }))) / random,
        gap: enjoyed(people(page.filter(({ lane }) => lane === 'match'))) - enjoyed(people(page)),
      }
    })
  })
  for (const field of ['counts', 'accounts']) {
    const ratios = results.map((result) => result[field])
    const lowest = Math.min(...ratios)
    context.diagnostic(`with ${field}: lowest ${lowest.toFixed(2)}, average ${average(ratios).toFixed(2)}`)
    assert.ok(lowest >= 1.5)
  }
  assert.ok(average(results.map(({ gap }) => gap)) > 0)
})

test('every new creator gets 100 people inside the promised number of pages', (context) => {
  const crowd = makeCreators(200, makeRandom(7))
  const newcomers = crowd.filter(({ shown }) => shown < 100)
  const missing = newcomers.reduce((total, { shown }) => total + 100 - shown, 0)
  const promisedPages = Math.ceil(missing / 2)
  const people = Object.values(everyone)
  let pages = 0
  while (newcomers.some(({ shown }) => shown < 100) && pages <= promisedPages) {
    const history = people[pages % people.length]
    for (const { creator } of rank(crowd, history, { limit: 10, now: NOW, seed: `person ${pages}` })) {
      creator.shown += 1
    }
    pages += 1
  }
  context.diagnostic(`${newcomers.length} new creators, ${pages} pages used, ${promisedPages} pages promised`)
  assert.ok(newcomers.every(({ shown }) => shown >= 100))
  assert.ok(pages <= promisedPages)
})

test('first-time visitors also bring every new creator to 100 people', (context) => {
  const random = makeRandom(7)
  const crowd = makeCreators(200, makeRandom(7))
  const newcomers = crowd.filter(({ shown }) => shown < 100)
  const promisedPages = Math.ceil(newcomers.reduce((total, { shown }) => total + 100 - shown, 0) / 2)
  const responses = []
  let pages = 0
  while (newcomers.some(({ shown }) => shown < 100) && pages <= promisedPages) {
    const page = rank(crowd, newListener, { limit: 10, now: NOW, seed: `visitor ${pages}`, responses })
    for (const { creator } of page) {
      const response = { accountId: `visitor ${pages}`, at: NOW, ...didFinish(creator, random) }
      responses.push(response)
      creator.shown += 1
      creator.finished += Number(response.finished)
      creator.returned += Number(response.returned)
    }
    pages += 1
  }
  context.diagnostic(`${newcomers.filter(({ shown }) => shown >= 100).length} of ${newcomers.length} new creators, ${pages} pages used, ${promisedPages} pages promised`)
  assert.ok(newcomers.every(({ shown }) => shown >= 100))
  assert.ok(pages <= promisedPages)
})

test('a small real public still gives a creator the next step', () => {
  const small = { id: 'small', name: 'Small', medium: 'music', genre: 'fuji', mood: 'joyful', quality: 0.65, shown: 0, finished: 0, returned: 0 }
  const others = realPublic(creators, makeRandom(3), 110)
  const random = makeRandom(4)
  const fans = Array.from({ length: 110 }, (_, person) => ({
    accountId: `real ${person}`,
    at: NOW - (person % 10) * DAY,
    ...didFinish(small, random),
  }))
  const responses = [...others, ...fans]
  const page = rank(addResponses([...creators, small], responses), newListener, { now: NOW, limit: 201, responses })
  const { lane, score } = page.find(({ creator }) => creator.id === 'small')
  const middle = page.map((entry) => entry.score).sort((left, right) => left - right)[100]
  assert.ok(['match', 'new', 'earned'].includes(lane))
  assert.ok(score > middle)
})

function trustedRows(creator, pool, people = 10) {
  return Array.from({ length: people }, (_, person) =>
    [creator, ...pool.slice(person * 9, person * 9 + 9)].map(({ id }) => ({
      accountId: `viewer ${creator.id} ${person}`,
      creatorId: id,
      finished: false,
      returned: false,
      at: NOW,
    })),
  ).flat()
}

test('after 100 people the next step depends on the response', () => {
  const base = { medium: 'music', genre: 'fuji', mood: 'joyful', place: 'Lagos', language: 'Yoruba' }
  const good = { ...base, id: 'good', name: 'Good', shown: 100, finished: 48, returned: 20 }
  const weak = { ...base, id: 'weak', name: 'Weak', shown: 100, finished: 5, returned: 0 }
  const settled = creators.filter(({ shown }) => shown > 10_000)
  const responses = [...trustedRows(good, settled), ...trustedRows(weak, settled)]
  const promised = Array.from({ length: 50 }, (_, seed) =>
    rank([...settled, good, weak], newListener, { limit: 10, seed: `step ${seed}`, responses }),
  )
    .flat()
    .filter(({ lane }) => lane === 'earned' || lane === 'first')
  assert.ok(promised.length > 0)
  assert.ok(ids(promised).every((id) => id === 'good'))
})

test('totals without account rows cannot earn the next step', () => {
  const base = { medium: 'music', genre: 'fuji', mood: 'joyful', place: 'Lagos' }
  const strong = { ...base, id: 'strong', name: 'Strong', shown: 100, finished: 60, returned: 30 }
  const settled = creators.filter(({ shown }) => shown > 10_000)
  const promised = Array.from({ length: 50 }, (_, seed) =>
    rank([...settled, strong], newListener, { limit: 10, seed: `totals ${seed}` }),
  )
    .flat()
    .filter(({ lane }) => lane === 'earned' || lane === 'first')
  assert.ok(!promised.some(({ creator }) => creator.id === 'strong'))
})

test('no more than two results in a row have the same genre and a page mixes kinds of work', () => {
  for (const [name, history] of Object.entries(everyone)) {
    for (let seed = 0; seed < 25; seed += 1) {
      const page = rank(creators, history, { now: NOW, seed: `${name}${seed}` })
      assert.ok(longestRun(page, 'genre') <= 2)
      assert.ok(new Set(page.slice(0, 10).map(({ creator }) => creator.medium)).size >= 3)
      assert.equal(new Set(ids(page)).size, 20)
    }
  }
})

test('calm highlife leads to calm work of a different kind', () => {
  const history = { events: [event('ada', 'like'), event('ada', 'repeat')] }
  const page = rank([...creators, calmHighlifeCreator], history, { now: NOW })
  const crossing = page.filter(({ creator, lane }) => lane === 'new' && creator.medium !== 'music')
  assert.ok(crossing.length > 0)
  assert.ok(crossing.every(({ creator }) => creator.mood === 'calm' || creator.place === 'Enugu'))
})

test('a new user gets a good and varied first page', (context) => {
  const responses = realPublic(creators, makeRandom(5))
  const pool = addResponses(creators, responses)
  const pages = Array.from({ length: 25 }, (_, seed) =>
    rank(pool, newListener, { limit: 10, seed: `new ${seed}`, responses }),
  )
  const settled = pages.flat().filter(({ lane }) => lane === 'match' || lane === 'new')
  const quality = average(settled.map(({ creator }) => creator.quality))
  const usual = average(creators.map((creator) => creator.quality))
  context.diagnostic(`invented quality: all creators ${usual.toFixed(3)}, first page ${quality.toFixed(3)}`)
  assert.ok(quality > usual * 1.2)
  for (const page of pages) {
    assert.equal(page.length, 10)
    assert.ok(new Set(page.map(({ creator }) => creator.medium)).size >= 4)
  }
})

test('interests chosen at the start work before the first play', () => {
  const page = rank(creators, { interests: { mood: ['calm'], medium: ['painting'] } }, {})
  const matches = page.filter(({ lane }) => lane === 'match')
  assert.ok(matches.every(({ creator }) => creator.mood === 'calm' || creator.medium === 'painting'))
  assert.match(matches[0].reason.text, /^You chose /)
})

test('one play changes the next page', () => {
  const pool = [...creators, calmHighlifeCreator]
  const before = rank(pool, newListener, { now: NOW, seed: 'one' })
  const after = rank(pool, { events: [event('ada', 'play')] }, { now: NOW, seed: 'one' })
  const highlifeOrCalm = (page) =>
    page.filter(({ creator }) => creator.genre === 'highlife' || creator.mood === 'calm').length
  assert.notDeepEqual(ids(before), ids(after))
  assert.ok(highlifeOrCalm(after) > highlifeOrCalm(before))
  assert.ok(!ids(after).includes('ada'))
})

test('a skip lowers similar work', () => {
  const pool = [...creators, calmHighlifeCreator]
  const highlife = (history) =>
    rank(pool, history, { now: NOW, limit: 60 }).filter(({ creator }) => creator.genre === 'highlife').length
  assert.ok(highlife({ events: [event('ada', 'skip')] }) < highlife({ events: [event('ada', 'like')] }))
})

test('every reason is true', () => {
  const actions = {
    open: 'opened',
    play: 'played.',
    finish: 'finished',
    repeat: 'again',
    like: 'liked',
    gift: 'gift',
  }
  for (const [name, history] of Object.entries(everyone)) {
    for (const { creator, lane, reason } of rank(creators, history, { now: NOW, seed: name, limit: 60 })) {
      const own = history.events.filter(({ creatorId }) => creatorId === reason.because)
      if (reason.because) {
        const source = creators.find(({ id }) => id === reason.because)
        assert.ok(reason.shared.length > 0)
        assert.ok(reason.shared.every((field) => creator[field] === source[field]))
        assert.ok(reason.text.includes(source.name))
        assert.ok(own.some(({ type }) => type in actions && reason.text.includes(actions[type])))
      }
      if (lane === 'first') assert.ok(creator.shown < 100)
      if (lane === 'earned') assert.ok(creator.shown >= 100 && creator.shown < 10_000)
      if (lane === 'new') assert.ok(!own.some(({ creatorId }) => creatorId === creator.id))
      for (const [, finished, shown] of reason.text.matchAll(/(\d+) of (?:the first )?(\d+) people/g)) {
        assert.deepEqual([Number(finished), Number(shown)], [creator.finished, creator.shown])
      }
      assert.ok(reason.text.length > 0)
    }
  }
})

test('money and false counts do not buy a place', () => {
  const options = { now: NOW, seed: 'fair' }
  const target = creators.find(({ shown }) => shown > 0 && shown < 100)
  const change = (extra) => creators.map((creator) => (creator === target ? { ...creator, ...extra } : creator))
  const normal = ids(rank(creators, histories.boldLagos, options))
  assert.deepEqual(ids(rank(change({ paid: 1e9, gifts: 1e9, promoted: true }), histories.boldLagos, options)), normal)
  const honestMaximum = { finished: target.shown, returned: target.shown }
  assert.deepEqual(
    ids(rank(change({ finished: 1e9, returned: 1e9 }), histories.boldLagos, options)),
    ids(rank(change(honestMaximum), histories.boldLagos, options)),
  )
})

test('300 false accounts do not push a weak creator far up when only totals are known', (context) => {
  const seeds = Array.from({ length: 12 }, (_, seed) => `visit ${seed}`)
  const weakest = creators
    .filter(({ shown }) => shown >= 100 && shown < 2_000)
    .sort((left, right) => left.quality - right.quality)
    .slice(0, 5)
  const shareOfPages = (pool, history, id) =>
    average(seeds.map((seed) => Number(ids(rank(pool, history, { now: NOW, seed })).includes(id))))
  for (const [name, history] of Object.entries(everyone)) {
    const shares = weakest.map((target) => {
      const { shown, finished, returned } = target
      const pushed = { ...target, shown: shown + 300, finished: finished + 300, returned: returned + 300 }
      const attacked = creators.map((creator) => (creator === target ? pushed : creator))
      return [shareOfPages(creators, history, target.id), shareOfPages(attacked, history, target.id)]
    })
    const before = average(shares.map(([share]) => share))
    const after = average(shares.map(([, share]) => share))
    context.diagnostic(`${name}: on ${(before * 100).toFixed(0)}% of pages before, ${(after * 100).toFixed(0)}% after`)
    assert.ok(after - before <= 0.05)
  }
})

const ATTACKS = {
  'one creator only': { others: 0, days: 1 },
  'four other creators for cover, one day': { others: 4, days: 1 },
  'four other creators for cover, 30 days': { others: 4, days: 30 },
}

for (const [attack, plan] of Object.entries(ATTACKS)) {
  test(`with account rows, 300 false accounts stay at 5% or less of new-user pages: ${attack}`, (context) => {
    const honest = realPublic(creators, makeRandom(5))
    const seeds = Array.from({ length: 12 }, (_, seed) => `visit ${seed}`)
    const weakest = creators
      .filter(({ shown }) => shown >= 100 && shown < 2_000)
      .sort((left, right) => left.quality - right.quality)
      .slice(0, 5)
    const shareOfPages = (responses, history, id) => {
      const pool = addResponses(creators, responses)
      return average(seeds.map((seed) => Number(ids(rank(pool, history, { now: NOW, seed, responses })).includes(id))))
    }
    const share = (history, attacked) =>
      average(
        weakest.map((target) => {
          const extra = attacked ? falseAccounts(target, creators, makeRandom(6), plan) : []
          return shareOfPages([...honest, ...extra], history, target.id)
        }),
      )
    const results = Object.entries(everyone).map(([name, history]) => [name, share(history, false), share(history, true)])
    for (const [name, before, after] of results) {
      context.diagnostic(`${name}: ${(before * 100).toFixed(0)}% before, ${(after * 100).toFixed(0)}% after`)
    }
    const [, , newUserShare] = results.find(([name]) => name === 'newListener')
    assert.ok(newUserShare <= 0.05)
  })
}

test('the same input and seed give the same page', () => {
  const first = rank(creators, histories.boldLagos, { now: NOW, seed: 'same' })
  const second = rank(creators, histories.boldLagos, { now: NOW, seed: 'same' })
  assert.deepEqual(first, second)
  const other = rank(creators, histories.boldLagos, { now: NOW, seed: 'other' })
  assert.notDeepEqual(ids(first), ids(other))
})

test('500 plays in one day count as one play', () => {
  const once = { events: [event('c3', 'play')] }
  const many = { events: Array.from({ length: 500 }, () => event('c3', 'play')) }
  assert.deepEqual(rank(creators, many, { now: NOW }), rank(creators, once, { now: NOW }))
})

test('a tab shows one kind of work, and small or empty input is safe', () => {
  const tab = rank(creators, histories.calmHighlife, { medium: 'painting', now: NOW })
  assert.ok(tab.every(({ creator }) => creator.medium === 'painting'))
  assert.equal(tab.length, 20)
  assert.deepEqual(rank([], newListener, {}), [])
  assert.deepEqual(rank([]), [])
  assert.equal(rank([{ id: 'only', name: 'Only', medium: 'music' }]).length, 1)
})

test('5,000 creators are ranked quickly', (context) => {
  const crowd = makeCreators(5_000, makeRandom(9))
  const start = performance.now()
  rank(crowd, histories.calmHighlife, { now: NOW })
  const time = performance.now() - start
  context.diagnostic(`5,000 creators in ${time.toFixed(1)} ms`)
  assert.ok(time < 500)
})

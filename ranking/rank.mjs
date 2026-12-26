const FIELD_WEIGHTS = { mood: 0.3, genre: 0.25, medium: 0.15, place: 0.15, language: 0.1 }
const FIELDS = Object.keys(FIELD_WEIGHTS)
const SIGNALS = { skip: -3, shown: 0, open: 1, play: 1.5, finish: 3, repeat: 4, like: 4, gift: 5 }
const INTEREST_STRENGTH = 4
const CREATOR_STRENGTH_LIMIT = 8
const DOUBT = 3
const TRUST_POINT = 4
const TASTE_SHARE = 0.85
const RESPONSE_WEIGHT = 0.5
const RESPONSE_CEILING = 1.25
const NEED_WEIGHT = 0.1
const DAY = 86_400_000
const HALF_LIFE = 30 * DAY

const FIRST_PEOPLE = 100
const EARNED_PEOPLE = [1_000, 10_000]
const PRIOR_PEOPLE = 20
const USUAL_RESPONSE = 0.25
const FIRST_TRUSTED_CREATORS = 5
const FULLY_TRUSTED_CREATORS = 10
const TRUSTED_PEOPLE_PER_DAY = 20

const PAGE_PATTERN = ['match', 'match', 'first', 'new', 'match', 'earned', 'match', 'first', 'new', 'match']
const LANE_FALLBACKS = {
  match: ['match', 'again'],
  new: ['new', 'match', 'again'],
  first: ['first', 'earned', 'match', 'again'],
  earned: ['earned', 'first', 'match', 'again'],
}
const RECENT_PICKS = 3
const SAMENESS = { genre: 0.08, medium: 0.01, mood: 0.02 }
const JITTER = 0.04

const ACTION_WORDS = {
  open: 'whose page you opened',
  play: 'whose work you played',
  finish: 'whose work you finished',
  repeat: 'whose work you played again',
  like: 'whose work you liked',
  gift: 'who got a gift from you',
}
const TAG_WORDS = {
  mood: (value) => value,
  genre: (value) => value,
  medium: (value) => value,
  place: (value) => `from ${value}`,
  language: (value) => `in ${value}`,
}

const clamp = (value, low, high) => Math.max(low, Math.min(high, value))
const sum = (values) => values.reduce((total, value) => total + value, 0)
const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1)

export function rank(creators, history, options) {
  const { events = [], interests = {} } = history ?? {}
  const { limit = 20, medium = null, seed = '', now = latestTime(events), responses = [] } = options ?? {}
  const taste = readTaste(creators, events, interests, now)
  const { counts: trusted, rows } = trustedCounts(creators, responses)
  const usual = usualResponses(creators, trusted, rows)
  const candidates = creators
    .filter((creator) => medium === null || creator.medium === medium)
    .map((creator) => assess(creator, trusted.get(creator), rows.get(creator.id) ?? 0, taste, usual, seed))
  const size = Math.min(limit, candidates.length)
  const page = []
  while (page.length < size) page.push(pickNext(candidates, page))
  return page.map((pick) => present(pick, taste))
}

function latestTime(events) {
  return events.reduce((latest, event) => Math.max(latest, event.at), 0)
}

function readTaste(creators, events, interests, now) {
  const met = readMeetings(creators, events, now)
  const totals = Object.fromEntries(FIELDS.map((field) => [field, new Map()]))
  const add = (field, value, strength) =>
    totals[field].set(value, (totals[field].get(value) ?? 0) + strength)

  for (const { creator, strength } of met.values()) {
    for (const field of FIELDS) if (creator[field]) add(field, creator[field], strength)
  }
  for (const field of FIELDS) {
    for (const value of interests[field] ?? []) add(field, value, INTEREST_STRENGTH)
  }

  const chosen = sum(FIELDS.map((field) => (interests[field] ?? []).length))
  const evidence =
    chosen * INTEREST_STRENGTH + sum([...met.values()].map(({ strength }) => Math.abs(strength)))
  return {
    met,
    interests,
    affinities: Object.fromEntries(FIELDS.map((field) => [field, toAffinities(totals[field])])),
    trust: evidence / (evidence + TRUST_POINT),
  }
}

function readMeetings(creators, events, now) {
  const byId = new Map(creators.map((creator) => [creator.id, creator]))
  const counted = new Set()
  const met = new Map()
  for (const { creatorId, type, at } of events) {
    const key = `${creatorId}|${type}|${Math.floor(at / DAY)}`
    if (!byId.has(creatorId) || !(type in SIGNALS) || counted.has(key)) continue
    counted.add(key)
    const meeting = met.get(creatorId) ?? { creator: byId.get(creatorId), strength: 0, best: 'shown' }
    const freshness = 0.5 ** (Math.max(0, now - at) / HALF_LIFE)
    meeting.strength = clamp(
      meeting.strength + SIGNALS[type] * freshness,
      -CREATOR_STRENGTH_LIMIT,
      CREATOR_STRENGTH_LIMIT,
    )
    if (SIGNALS[type] > SIGNALS[meeting.best]) meeting.best = type
    met.set(creatorId, meeting)
  }
  return met
}

function toAffinities(totals) {
  const strongest = Math.max(0, ...[...totals.values()].map(Math.abs))
  return new Map([...totals].map(([value, total]) => [value, total / (strongest + DOUBT)]))
}

function honestCounts({ shown = 0, finished = 0, returned = 0 }) {
  return {
    shown,
    finished: clamp(finished, 0, shown),
    returned: clamp(returned, 0, shown),
  }
}

function trustedCounts(creators, responses) {
  const trustOf = accountTrust(responses)
  const people = groupBy(
    responses.filter(({ accountId }) => trustOf.get(accountId) > 0),
    ({ creatorId, at }) => `${creatorId}|${Math.floor(at / DAY)}`,
  )
  const held = new Map()
  const rows = new Map()
  const holdBack = (response, share) => {
    const total = held.get(response.creatorId) ?? { shown: 0, finished: 0, returned: 0 }
    total.shown += share
    if (response.finished) total.finished += share
    if (response.returned) total.returned += share
    held.set(response.creatorId, total)
  }
  for (const response of responses) {
    if (trustOf.get(response.accountId) === 0) holdBack(response, 1)
  }
  for (const sameDay of people.values()) {
    const arrived = sum(sameDay.map(({ accountId }) => trustOf.get(accountId)))
    const accepted = Math.min(1, TRUSTED_PEOPLE_PER_DAY / arrived)
    for (const response of sameDay) {
      const share = accepted * trustOf.get(response.accountId)
      holdBack(response, 1 - share)
      rows.set(response.creatorId, (rows.get(response.creatorId) ?? 0) + share)
    }
  }
  const counts = new Map(
    creators.map((creator) => [creator, withoutHeld(honestCounts(creator), held.get(creator.id))]),
  )
  return { counts, rows }
}

function accountTrust(responses) {
  const trust = new Map()
  for (const [accountId, own] of groupBy(responses, (response) => response.accountId)) {
    const varied = new Set(own.map(({ creatorId }) => creatorId)).size
    trust.set(accountId, clamp((varied - FIRST_TRUSTED_CREATORS) / (FULLY_TRUSTED_CREATORS - FIRST_TRUSTED_CREATORS), 0, 1))
  }
  return trust
}

function withoutHeld(counts, held) {
  if (held === undefined) return counts
  return honestCounts({
    shown: Math.max(0, counts.shown - held.shown),
    finished: counts.finished - held.finished,
    returned: counts.returned - held.returned,
  })
}

function groupBy(items, keyOf) {
  const groups = new Map()
  for (const item of items) {
    const key = keyOf(item)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(item)
  }
  return groups
}

function usualResponses(creators, trusted, rows) {
  const byMedium = new Map()
  for (const creator of creators) {
    if ((rows.get(creator.id) ?? 0) === 0) continue
    const counts = trusted.get(creator)
    if (counts.shown < FIRST_PEOPLE) continue
    const rates = byMedium.get(creator.medium) ?? []
    rates.push((counts.finished + 2 * counts.returned) / (3 * counts.shown))
    byMedium.set(creator.medium, rates)
  }
  return new Map([...byMedium].map(([medium, rates]) => [medium, sum(rates) / rates.length]))
}

function assess(creator, trusted, proven, taste, usual, seed) {
  const counts = honestCounts(creator)
  const usualResponse = usual.get(creator.medium) ?? USUAL_RESPONSE
  const response =
    proven > 0
      ? (trusted.finished + 2 * trusted.returned + 3 * PRIOR_PEOPLE * usualResponse) /
        (3 * (trusted.shown + PRIOR_PEOPLE))
      : (3 * PRIOR_PEOPLE * usualResponse) / (3 * (counts.shown + PRIOR_PEOPLE))
  const ceiling = proven > 0 ? RESPONSE_CEILING * usualResponse : usualResponse
  const useful = Math.min(response, ceiling)
  const tasteShare = TASTE_SHARE * taste.trust
  const score =
    tasteShare * fitToTaste(creator, taste) +
    (1 - tasteShare) * RESPONSE_WEIGHT * (useful / (useful + usualResponse)) +
    JITTER * hashToUnit(`${seed}|${creator.id}`)
  const promise = promisedPeople(counts.shown, useful > usualResponse)
  return {
    creator,
    counts,
    score,
    need: promise === 0 ? 0 : 1 - counts.shown / promise,
    lanes: lanesFor(creator, counts, promise, taste),
    placed: false,
    lane: null,
  }
}

function fitToTaste(creator, { affinities }) {
  const present = FIELDS.filter((field) => creator[field])
  const total = sum(
    present.map((field) => FIELD_WEIGHTS[field] * (affinities[field].get(creator[field]) ?? 0)),
  )
  return total / (sum(present.map((field) => FIELD_WEIGHTS[field])) || 1)
}

function promisedPeople(shown, responseIsGood) {
  if (shown < FIRST_PEOPLE) return FIRST_PEOPLE
  if (!responseIsGood) return 0
  return EARNED_PEOPLE.find((people) => shown < people) ?? 0
}

function lanesFor(creator, counts, promise, { met, affinities }) {
  if (met.has(creator.id)) return ['again']
  const lanes = ['match']
  if (!affinities.genre.has(creator.genre)) lanes.push('new')
  if (promise === FIRST_PEOPLE) lanes.push('first')
  if (promise > FIRST_PEOPLE) lanes.push('earned')
  return lanes
}

function pickNext(candidates, page) {
  const wanted = LANE_FALLBACKS[PAGE_PATTERN[page.length % PAGE_PATTERN.length]]
  const waiting = candidates.filter((candidate) => !candidate.placed)
  const lane = wanted.find((name) => waiting.some(({ lanes }) => lanes.includes(name))) ?? 'match'
  const recent = page.slice(-RECENT_PICKS)
  const pool = avoidThirdInARow(waiting.filter(({ lanes }) => lanes.includes(lane)), recent)
  const pick = best(pool, (candidate) => laneScore(candidate, lane) - sameness(candidate, recent))
  pick.placed = true
  pick.lane = lane
  return pick
}

function avoidThirdInARow(pool, recent) {
  const [first, second] = recent.slice(-2).map(({ creator }) => creator.genre)
  if (first === undefined || first !== second) return pool
  const different = pool.filter(({ creator }) => creator.genre !== first)
  return different.length > 0 ? different : pool
}

function laneScore({ score, need }, lane) {
  return lane === 'first' || lane === 'earned' ? score + NEED_WEIGHT * need : score
}

function sameness({ creator }, recent) {
  let cost = 0
  for (const pick of recent) {
    for (const field in SAMENESS) {
      if (creator[field] && creator[field] === pick.creator[field]) cost += SAMENESS[field]
    }
  }
  return cost
}

function best(items, scoreOf) {
  let winner = items[0]
  let winningScore = -Infinity
  for (const item of items) {
    const score = scoreOf(item)
    if (score <= winningScore) continue
    winner = item
    winningScore = score
  }
  return winner
}

function present(pick, taste) {
  const { creator, lane, score } = pick
  const match = matchReason(creator, taste)
  const reason = { because: null, shared: [], ...match }
  reason.text = [laneSentence(pick, taste), match?.text ?? responseSentence(pick)]
    .filter(Boolean)
    .join(' ')
  return { creator, lane, score, reason }
}

function laneSentence({ creator, counts, lane }, { affinities }) {
  if (lane === 'again') return 'You have seen this creator before.'
  if (lane === 'first') return `New here: ${countPeople(counts.shown)} so far.`
  if (lane === 'earned') return `Rising: ${counts.finished} of the first ${counts.shown} people finished.`
  if (lane === 'new') {
    const newTag = affinities.medium.has(creator.medium) ? creator.genre : creator.medium
    return `New for you: ${newTag}.`
  }
  return null
}

function countPeople(shown) {
  if (shown === 0) return 'nobody has seen this creator'
  return shown === 1 ? '1 person has seen this creator' : `${shown} people have seen this creator`
}

function responseSentence({ counts, lane }) {
  if (lane !== 'match' && lane !== 'new') return null
  return counts.shown === 0
    ? 'Nobody has seen this creator yet.'
    : `${counts.finished} of ${counts.shown} people finished.`
}

function matchReason(creator, { met, interests }) {
  const links = [...met.values()]
    .filter((meeting) => meeting.strength > 0 && meeting.creator.id !== creator.id)
    .map((meeting) => ({ ...meeting, shared: sharedFields(creator, meeting.creator) }))
    .filter(({ shared }) => shared.length > 0)
  if (links.length > 0) {
    const link = best(
      links,
      ({ strength, shared }) => strength * sum(shared.map((field) => FIELD_WEIGHTS[field])),
    )
    return {
      because: link.creator.id,
      shared: link.shared,
      text: `${capitalise(describeTags(creator, link.shared))}, like ${link.creator.name}, ${ACTION_WORDS[link.best]}.`,
    }
  }
  const chosen = FIELDS.filter((field) => interests[field]?.includes(creator[field]))
  if (chosen.length === 0) return null
  return { shared: chosen, text: `You chose ${describeTags(creator, chosen)}.` }
}

function sharedFields(creator, other) {
  return FIELDS.filter((field) => creator[field] && creator[field] === other[field])
}

function describeTags(creator, fields) {
  return fields.slice(0, 2).map((field) => TAG_WORDS[field](creator[field])).join(' and ')
}

function hashToUnit(text) {
  let hash = 2166136261
  for (let index = 0; index < text.length; index += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 16777619)
  }
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507)
  return ((hash ^ (hash >>> 13)) >>> 0) / 4294967296
}

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { useClerk } from '@clerk/tanstack-react-start'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { buildCatalogue, isSong } from '#/catalogue/catalogue'
import type { Creator, PlacedWork, Song, Work } from '#/catalogue/catalogue'
import { mergeCreators } from '#/catalogue/merge'
import type { FeedData } from '#/catalogue/merge'
import { GENRES, MEDIA, MOODS, NO_INTERESTS } from '#/catalogue/vocabulary'
import type { Interests } from '#/catalogue/vocabulary'
import type { Taste, TasteEvent, TasteEventType } from '#/taste/taste'
import { closeTo, recommend } from '#/taste/recommend'
import type { Moment, Pick } from '#/taste/recommend'
import { TABS, kindLine, pickReason } from './present'
import type { Tab } from './present'
import * as P from './present'

const FIELD_PEOPLE: Record<string, string> = {
  Music: 'musicians',
  Drawings: 'people who draw',
  Paintings: 'painters',
  Photography: 'photographers',
  Film: 'film makers',
  Fashion: 'designers',
}

const EVENT_TYPES: readonly TasteEventType[] = [
  'open',
  'play',
  'finish',
  'repeat',
  'skip',
  'like',
]

function isTasteType(type: string): type is TasteEventType {
  return (EVENT_TYPES as readonly string[]).includes(type)
}

const SESSION_NOW = Date.now()

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

function tabFromHash(hash: string): Tab | null {
  const clean = hash.replace(/^#/, '')
  return (
    TABS.find((item) => item.toLowerCase().replace(' ', '-') === clean) ?? null
  )
}

function subscribeHash(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  window.addEventListener('popstate', onChange)
  return () => {
    window.removeEventListener('hashchange', onChange)
    window.removeEventListener('popstate', onChange)
  }
}

function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  )
}

function Icon({ name }: { name: string }) {
  return (
    <svg className="icon" aria-hidden="true">
      <use href={`#i-${name}`} />
    </svg>
  )
}

function WorkPicture({ work, eager = false }: { work: Work; eager?: boolean }) {
  if (!work.image) {
    return (
      <span
        className="fallback"
        style={{
          background: `linear-gradient(140deg, ${work.tone}, #141417 82%)`,
        }}
      >
        <span>{work.title}</span>
      </span>
    )
  }
  return (
    <img
      src={work.image}
      alt=""
      style={{ objectPosition: work.focus }}
      loading={eager ? undefined : 'lazy'}
      decoding={eager ? 'sync' : 'async'}
    />
  )
}

function HeartButton({
  work,
  liked,
  onLike,
}: {
  work: PlacedWork | null
  liked: boolean
  onLike: (work: PlacedWork) => void
}) {
  if (!work) {
    return (
      <button className="heart" type="button" aria-label="Like" disabled>
        <Icon name="heart" />
      </button>
    )
  }
  return (
    <button
      className="heart"
      type="button"
      aria-pressed={liked}
      aria-label={`Like ${work.title}`}
      onClick={(event) => {
        event.stopPropagation()
        onLike(work)
      }}
    >
      <Icon name={liked ? 'heart-fill' : 'heart'} />
    </button>
  )
}

interface CardActions {
  liked: Set<string>
  onLike: (work: PlacedWork) => void
  onOpen: (work: PlacedWork) => void
  onPlay: (work: PlacedWork, queue?: Song[]) => void
}

function SongCard({
  work,
  playing,
  actions,
}: {
  work: Song
  playing: boolean
  actions: CardActions
}) {
  return (
    <article
      className={`song ${playing ? 'playing' : ''}`}
      data-creator-id={work.creator.id}
      data-work-id={work.id}
    >
      <button
        className="cover"
        type="button"
        onClick={() => actions.onPlay(work)}
        aria-label={`Play ${work.title} by ${work.creator.name}`}
      >
        <WorkPicture work={work} />
        <span className="badge">
          <Icon name={playing ? 'pause-fill' : 'play-fill'} />
        </span>
      </button>
      <div className="line">
        <button
          className="words"
          type="button"
          onClick={() => actions.onOpen(work)}
        >
          <span className="name">{work.title}</span>
          <span className="kind">
            {work.creator.name} · {work.creator.sample ? 'Sample' : 'Creator'}
          </span>
        </button>
      </div>
    </article>
  )
}

function Piece({
  work,
  ratio,
  actions,
}: {
  work: PlacedWork
  ratio?: number
  actions: CardActions
}) {
  return (
    <figure
      className="piece"
      style={ratio ? { flex: `${ratio} 1 0` } : undefined}
      data-creator-id={work.creator.id}
      data-work-id={work.id}
    >
      <button
        className="view"
        type="button"
        style={ratio ? { aspectRatio: String(ratio) } : undefined}
        onClick={() => actions.onOpen(work)}
        aria-label={`Open ${work.title} by ${work.creator.name}`}
      >
        <WorkPicture work={work} />
      </button>
      <figcaption className="label">
        <div>
          <p className="name">{work.title}</p>
          <p className="kind">{kindLine(work.creator)}</p>
        </div>
        <HeartButton
          work={work}
          liked={actions.liked.has(work.id)}
          onLike={actions.onLike}
        />
      </figcaption>
    </figure>
  )
}

function PieceRows({
  pieces,
  targets,
  actions,
}: {
  pieces: readonly PlacedWork[]
  targets: readonly number[]
  actions: CardActions
}) {
  const groups = P.rowGroups(pieces, targets)
  return (
    <>
      {groups.map((group, index) => (
        <div className="row" key={index}>
          {group.entries.map(({ work, ratio }) => (
            <Piece
              key={work.id}
              work={work}
              ratio={Number(ratio.toFixed(3))}
              actions={actions}
            />
          ))}
        </div>
      ))}
    </>
  )
}

function PersonRow({
  creator,
  actions,
}: {
  creator: Creator
  actions: CardActions
}) {
  const work = creator.works[0]
  return (
    <li className="person" data-creator-id={creator.id} data-work-id={work.id}>
      <button className="go" type="button" onClick={() => actions.onOpen(work)}>
        <WorkPicture work={work} />
        <span className="words">
          <span className="name">{creator.name}</span>
          <span className="kind">{kindLine(creator)}</span>
        </span>
      </button>
      <span className="few">
        {creator.shown} {creator.shown === 1 ? 'person' : 'people'}
      </span>
    </li>
  )
}

function TrackRow({
  work,
  playing,
  actions,
}: {
  work: Song
  playing: boolean
  actions: CardActions
}) {
  return (
    <li
      className={`track ${playing ? 'playing' : ''}`}
      data-creator-id={work.creator.id}
      data-work-id={work.id}
    >
      <button
        className="thumb"
        type="button"
        onClick={() => actions.onPlay(work)}
        aria-label={`Play ${work.title}`}
      >
        <WorkPicture work={work} />
        <Icon name={playing ? 'pause-fill' : 'play-fill'} />
      </button>
      <button
        className="words"
        type="button"
        onClick={() => actions.onOpen(work)}
      >
        <span className="name">{work.title}</span>
        <span className="kind">{work.creator.name}</span>
      </button>
      <span className="kind">
        {work.creator.place}, {work.creator.genre}
      </span>
      <time>{clock(work.seconds)}</time>
      <HeartButton
        work={work}
        liked={actions.liked.has(work.id)}
        onLike={actions.onLike}
      />
    </li>
  )
}

function Slice({
  entry,
  wide,
  playing,
  actions,
  onWiden,
}: {
  entry: Pick
  wide: boolean
  playing: boolean
  actions: CardActions
  onWiden: (creatorId: string | null) => void
}) {
  const { creator, reason } = entry
  const work = creator.works[0]
  const text = reason.text
  return (
    <article
      className={`slice ${wide ? 'wide' : ''}`}
      data-creator={creator.id}
      data-creator-id={creator.id}
      data-work-id={work.id}
      onMouseEnter={() => onWiden(creator.id)}
      onMouseLeave={() => onWiden(null)}
      onFocus={() => onWiden(creator.id)}
      onBlur={() => onWiden(null)}
    >
      <div className="frame">
        <button
          type="button"
          onClick={() => actions.onOpen(work)}
          aria-label={`Open ${work.title} by ${creator.name}`}
        >
          <WorkPicture work={work} eager />
        </button>
        <div className="story">
          <h2>{work.title}</h2>
          <p>{text}</p>
          <div className="actions">
            {work.audio ? (
              <button
                className="main-action"
                type="button"
                onClick={() => actions.onPlay(work)}
              >
                <Icon name={playing ? 'pause-fill' : 'play-fill'} />
                {playing ? 'Pause' : 'Play'}
              </button>
            ) : (
              <button
                className="main-action"
                type="button"
                onClick={() => actions.onOpen(work)}
              >
                <Icon name="arrow-right" />
                {work.video ? 'Watch' : 'Look closer'}
              </button>
            )}
            <HeartButton
              work={work}
              liked={actions.liked.has(work.id)}
              onLike={actions.onLike}
            />
          </div>
        </div>
      </div>
      <p className="name">{creator.name}</p>
      <p className="kind">{kindLine(creator)}</p>
    </article>
  )
}

function Section({
  heading,
  note,
  children,
}: {
  heading: ReactNode
  note?: string
  children: ReactNode
}) {
  return (
    <section>
      <div className="title">
        <h2>{heading}</h2>
        {note ? <p>{note}</p> : null}
      </div>
      {children}
    </section>
  )
}

function BecauseBlock({
  view,
  actions,
  small,
}: {
  view: NonNullable<ReturnType<typeof P.becauseSectionView>>
  actions: CardActions
  small: boolean
}) {
  const heading = (
    <>
      {view.heading} <i>{view.work.title}</i>
    </>
  )
  if (view.layout === 'rail') {
    const songs = view.songs.filter(isSong)
    return (
      <Section heading={heading} note={view.note}>
        <div className="rail">
          {songs.map((song) => (
            <SongCard
              key={song.id}
              work={song}
              playing={false}
              actions={actions}
            />
          ))}
        </div>
      </Section>
    )
  }
  return (
    <Section heading={heading} note={view.note}>
      {view.layout === 'spread' && view.pieces.length === 5 && !small ? (
        <div className="spread">
          {view.pieces.map((work) => (
            <Piece key={work.id} work={work} actions={actions} />
          ))}
        </div>
      ) : (
        <PieceRows
          pieces={view.pieces}
          targets={small ? [1.3] : [4.2]}
          actions={actions}
        />
      )}
    </Section>
  )
}

function TasteDialog({
  interests,
  onClose,
  onSave,
  onSignOut,
}: {
  interests: Interests
  onClose: () => void
  onSave: (interests: Interests) => void
  onSignOut: () => void
}) {
  const ref = useRef<HTMLDialogElement | null>(null)
  const [draft, setDraft] = useState<Interests>(interests)

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  const toggle = (field: keyof Interests, value: string) => {
    setDraft((current) => ({
      ...current,
      [field]: current[field].includes(value)
        ? current[field].filter((item) => item !== value)
        : [...current[field], value],
    }))
  }

  const genres = [...new Set(Object.values(GENRES).flat())].sort()
  const moods = [...MOODS]
  const choices: Array<{
    field: keyof Interests
    title: string
    values: readonly string[]
  }> = [
    { field: 'medium', title: 'Kinds of work', values: MEDIA },
    { field: 'mood', title: 'Moods', values: moods },
    { field: 'genre', title: 'Styles', values: genres },
  ]

  return (
    <dialog
      id="taste"
      ref={ref}
      className="glass"
      aria-label="Your taste"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close()
      }}
    >
      <div className="dialog-body">
        <h2>Your taste</h2>
        <p>
          Choose what you like. Newfound saves this to your account and learns
          from what you play and like.
        </p>
        {choices.map(({ field, title, values }) => (
          <fieldset key={field}>
            <legend>{title}</legend>
            <div className="checks">
              {values.map((value) => (
                <label className="check" key={value}>
                  <input
                    type="checkbox"
                    checked={draft[field].includes(value)}
                    onChange={() => toggle(field, value)}
                  />
                  <span>{value.charAt(0).toUpperCase() + value.slice(1)}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <div className="dialog-actions">
          <button
            className="main-action"
            type="button"
            onClick={() => {
              onSave(draft)
              onClose()
            }}
          >
            Save
          </button>
          <button className="plain" type="button" onClick={onClose}>
            Close
          </button>
          <button className="plain" type="button" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </div>
    </dialog>
  )
}

export function DiscoverPage() {
  const feed = useQuery(api.discover.feed) as FeedData | undefined
  const ensure = useMutation(api.people.ensure)
  const markShown = useMutation(api.events.markShown)
  const record = useMutation(api.events.record)
  const toggleLikeMutation = useMutation(api.likes.toggle)
  const setInterestsMutation = useMutation(api.people.setInterests)
  const { signOut } = useClerk()

  useEffect(() => {
    ensure({}).catch(() => undefined)
  }, [ensure])

  const entries = useMemo(() => mergeCreators(feed ?? null), [feed])
  const catalogue = useMemo(() => buildCatalogue(entries), [entries])
  const liked = useMemo(
    () => new Set(feed?.viewer.likes ?? []),
    [feed?.viewer.likes],
  )
  const interests = useMemo<Interests>(
    () => feed?.viewer.interests ?? NO_INTERESTS,
    [feed?.viewer.interests],
  )
  const taste = useMemo<Taste>(() => {
    const events: TasteEvent[] = []
    for (const event of feed?.viewer.events ?? []) {
      if (!isTasteType(event.type)) continue
      events.push({
        creatorId: event.creatorId,
        workId: event.workId ?? '',
        type: event.type,
        at: event.at,
      })
    }
    return { events, interests }
  }, [feed?.viewer.events, interests])
  const moment = useMemo<Moment>(
    () => ({
      now: SESSION_NOW,
      seed: feed?.viewer.accountKey ?? 'newfound',
      responses: feed?.responses ?? [],
    }),
    [feed?.viewer.accountKey, feed?.responses],
  )
  const ranked = useMemo(
    () => recommend(catalogue, taste, moment),
    [catalogue, taste, moment],
  )
  const picks = useMemo(() => P.pickMap(ranked), [ranked])

  const hash = useSyncExternalStore(
    subscribeHash,
    () => window.location.hash,
    () => '',
  )
  const [chosenTab, setChosenTab] = useState<Tab | null>(null)
  const tab = chosenTab ?? tabFromHash(hash) ?? 'For you'
  const [query, setQuery] = useState('')
  const [style, setStyle] = useState('all')
  const small = useMediaQuery('(max-width: 980px)')
  const compact = useMediaQuery('(max-width: 1180px)')

  const [wideId, setWideId] = useState<string | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [tasteOpen, setTasteOpen] = useState(false)
  const detailRef = useRef<HTMLDialogElement | null>(null)
  const membershipRef = useRef<HTMLDialogElement | null>(null)
  const mainRef = useRef<HTMLElement | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const shownRef = useRef(new Set<string>())

  const [song, setSong] = useState<Song | null>(null)
  const [queue, setQueue] = useState<Song[]>([])
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const finishedRef = useRef(new Set<string>())

  const send = (
    creatorId: string,
    workId: string | undefined,
    type: 'open' | 'play' | 'finish' | 'repeat' | 'skip',
  ) => {
    record({ creatorId, workId, type }).catch(() => undefined)
  }

  const onLike = (work: PlacedWork) => {
    toggleLikeMutation({
      workId: work.id,
      creatorId: work.creator.id,
    }).catch(() => undefined)
  }

  const detailWork = detailId
    ? (catalogue.workById.get(detailId) ?? null)
    : null

  const openWork = (work: PlacedWork) => {
    setDetailId(work.id)
    send(work.creator.id, work.id, 'open')
  }

  const startSong = (work: Song, list: Song[]) => {
    const repeat = finishedRef.current.has(work.id)
    setSong(work)
    setQueue(list.length > 0 ? list : catalogue.songs)
    setPosition(0)
    setPlaying(true)
    send(work.creator.id, work.id, repeat ? 'repeat' : 'play')
  }

  const playWork = (work: PlacedWork, list?: Song[]) => {
    if (!isSong(work)) {
      openWork(work)
      return
    }
    if (song?.id === work.id) {
      setPlaying((current) => !current)
      return
    }
    const nextQueue = (list && list.length > 0 ? list : catalogue.songs).filter(
      isSong,
    )
    if (!nextQueue.some((item) => item.id === work.id)) nextQueue.unshift(work)
    startSong(work, nextQueue)
  }

  const advance = (direction: number, manual: boolean) => {
    const list = queue.length > 0 ? queue : catalogue.songs
    if (list.length === 0) return
    const index = song ? list.findIndex((item) => item.id === song.id) : -1
    if (manual && song && !finishedRef.current.has(song.id)) {
      send(song.creator.id, song.id, 'skip')
    }
    const next = list[(index + direction + list.length) % list.length]
    if (next) startSong(next, list)
  }

  const handleEnded = () => {
    if (!song) return
    finishedRef.current.add(song.id)
    send(song.creator.id, song.id, 'finish')
    advance(1, false)
  }

  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !song) return
    if (playing) audio.play().catch(() => undefined)
    else audio.pause()
  }, [playing, song])

  useEffect(() => {
    const dialog = detailRef.current
    if (!dialog) return
    if (detailId && !dialog.open) dialog.showModal()
    if (!detailId && dialog.open) dialog.close()
    if (detailId) dialog.scrollTop = 0
  }, [detailId])

  useEffect(() => {
    const first = ranked[0]?.creator.works[0]
    const second = ranked[1]?.creator.works[0] ?? first
    if (first) document.body.style.setProperty('--tone-a', first.tone)
    if (second) document.body.style.setProperty('--tone-b', second.tone)
  }, [ranked])

  const viewKey = `${tab}|${query.trim()}|${style}|${catalogue.creators.length}`
  useEffect(() => {
    const root = mainRef.current
    if (!root || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(
      (items) => {
        for (const item of items) {
          if (!item.isIntersecting) continue
          const element = item.target as HTMLElement
          const creatorId = element.dataset.creatorId
          const workId = element.dataset.workId
          if (!creatorId || !workId) continue
          observer.unobserve(element)
          if (shownRef.current.has(creatorId)) continue
          shownRef.current.add(creatorId)
          markShown({ creatorId, workId }).catch(() => undefined)
        }
      },
      { threshold: 0.35 },
    )
    root
      .querySelectorAll<HTMLElement>('[data-creator-id]')
      .forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [viewKey, catalogue, markShown])

  const goTab = (next: Tab) => {
    setChosenTab(next)
    setQuery('')
    window.history.replaceState(
      null,
      '',
      next === 'For you'
        ? window.location.pathname
        : `#${next.toLowerCase().replace(' ', '-')}`,
    )
    window.scrollTo(0, 0)
  }

  const actions: CardActions = {
    liked,
    onLike,
    onOpen: openWork,
    onPlay: playWork,
  }

  const searchResults = query.trim() ? P.searchCreators(catalogue, query) : []
  const detailPick = detailWork ? picks.get(detailWork.creator.id) : undefined
  const detailReason = detailWork
    ? pickReason(detailPick, taste, catalogue)
    : ''
  const near = detailWork
    ? closeTo(catalogue, detailWork.creator, moment, 3)
    : []

  let content: ReactNode
  if (query.trim()) {
    const found = searchResults
    if (found.length === 0) {
      content = (
        <>
          <div className="head">
            <h1>Search</h1>
          </div>
          <div className="none">
            <h2>Nothing for "{query.trim()}"</h2>
            <p>Try a name, a city such as Jos, or a style such as highlife.</p>
          </div>
        </>
      )
    } else {
      const heard = found.flatMap((creator) => creator.works).filter(isSong)
      const seen = found
        .flatMap((creator) => creator.works)
        .filter((work) => !work.audio)
      content = (
        <>
          <div className="head">
            <h1>
              {found.length} {found.length === 1 ? 'creator' : 'creators'}
            </h1>
          </div>
          <ul className="people">
            {found.slice(0, 12).map((creator) => (
              <PersonRow key={creator.id} creator={creator} actions={actions} />
            ))}
          </ul>
          {heard.length > 0 ? (
            <Section heading="Songs">
              <div className="rail">
                {heard.map((work) => (
                  <SongCard
                    key={work.id}
                    work={work}
                    playing={playing && song?.id === work.id}
                    actions={actions}
                  />
                ))}
              </div>
            </Section>
          ) : null}
          {seen.length > 0 ? (
            <Section heading="Work">
              <PieceRows
                pieces={seen}
                targets={small ? [1.3] : [3.6]}
                actions={actions}
              />
            </Section>
          ) : null}
        </>
      )
    }
  } else if (tab === 'For you') {
    const view = P.forYouView(catalogue, taste, moment)
    const shown = new Set(view.lead.map(({ creator }) => creator.id))
    const blocks = view.sources
      .map((sourceId) =>
        P.becauseSectionView(catalogue, taste, moment, sourceId, shown),
      )
      .filter((block): block is NonNullable<typeof block> => block !== null)
    const quiet = view.ranked
      .filter(({ creator }) => creator.shown < 100)
      .slice(0, small ? 6 : 12)
      .map(({ creator }) => creator)
    const films = view.ranked
      .filter(({ creator }) => creator.medium === 'film')
      .map(({ creator }) => creator.works[0])
    const tasteWords = view.tastes
    content = (
      <>
        <div className="head">
          <h1 tabIndex={-1}>For you</h1>
          <p className="tuned" aria-live="polite">
            Tuned to{' '}
            {tasteWords.length > 0
              ? P.tasteText(tasteWords)
              : 'what you play and like'}
          </p>
        </div>
        <div className="lead">
          {view.lead.map((entry, index) => (
            <Slice
              key={entry.creator.id}
              entry={entry}
              wide={wideId ? wideId === entry.creator.id : index === 0}
              playing={playing && song?.id === entry.creator.works[0].id}
              actions={actions}
              onWiden={setWideId}
            />
          ))}
        </div>
        {blocks.slice(0, 2).map((block) => (
          <BecauseBlock
            key={block.source.id}
            view={block}
            actions={actions}
            small={small}
          />
        ))}
        <Section heading="Seen by fewer than 100 people">
          <ul className="people">
            {quiet.map((creator) => (
              <PersonRow key={creator.id} creator={creator} actions={actions} />
            ))}
          </ul>
        </Section>
        {blocks.slice(2).map((block) => (
          <BecauseBlock
            key={block.source.id}
            view={block}
            actions={actions}
            small={small}
          />
        ))}
        <Section heading="Short films">
          <div className="films">
            {films.map((work) => (
              <Piece key={work.id} work={work} actions={actions} />
            ))}
          </div>
        </Section>
      </>
    )
  } else if (tab === 'Music') {
    const view = P.musicView(catalogue, taste, moment, style)
    const covers = view.covers.filter(isSong)
    content = (
      <>
        <div className="head">
          <h1 tabIndex={-1}>Music</h1>
          <div className="styles">
            {['all', ...view.genres].map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={style === name}
                onClick={() => setStyle(name)}
              >
                {name.charAt(0).toUpperCase() + name.slice(1)}
              </button>
            ))}
          </div>
        </div>
        <div className={`wall ${covers.length === 18 ? 'full' : ''}`}>
          {covers.map((work) => (
            <SongCard
              key={work.id}
              work={work}
              playing={playing && song?.id === work.id}
              actions={actions}
            />
          ))}
        </div>
        <Section heading="Every song">
          <ul className="table">
            {view.all.map((work) => (
              <TrackRow
                key={work.id}
                work={work}
                playing={playing && song?.id === work.id}
                actions={actions}
              />
            ))}
          </ul>
        </Section>
      </>
    )
  } else {
    const medium = P.TAB_MEDIUM[tab]
    const items = P.artView(catalogue, taste, moment, medium)
    const shapes: Record<string, number[]> = {
      Paintings: [1.9, 2.9, 2.1],
      Drawings: [2.5, 3.2],
      Photography: [2.8, 2.2, 3],
      Film: [2.6],
      Fashion: [2.4, 3],
    }
    const targets = small ? [0.7, 1.3, 1.3] : (shapes[tab] ?? [2.4, 3])
    content = (
      <>
        <div className="head">
          <h1 tabIndex={-1}>{tab}</h1>
          <p className="tuned">
            {items.length} {FIELD_PEOPLE[tab]}, led by your taste
          </p>
        </div>
        <div
          className={`hang ${tab === 'Photography' || tab === 'Film' ? 'tight' : ''}`}
        >
          <PieceRows pieces={items} targets={targets} actions={actions} />
        </div>
      </>
    )
  }

  const seekMax = Math.max(song?.seconds ?? 1, 1)
  const seekPercent = `${Math.min(100, (position / seekMax) * 100).toFixed(2)}%`

  return (
    <>
      <header className="top glass">
        <span className="mark" aria-hidden="true" />
        <span className="word">Newfound</span>
        <nav className="tabs" aria-label="Kinds of work">
          {TABS.map((item) => (
            <button
              key={item}
              className="tab"
              type="button"
              aria-current={tab === item && !query ? 'page' : undefined}
              onClick={() => goTab(item)}
            >
              {item}
            </button>
          ))}
        </nav>
        <label className="search">
          <Icon name="magnifying-glass" />
          <span className="hidden-text">Search</span>
          <input
            type="search"
            placeholder={compact ? 'Search' : 'Name, city or style'}
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              window.scrollTo(0, 0)
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Escape' || !query) return
              event.preventDefault()
              setQuery('')
              window.scrollTo(0, 0)
            }}
          />
        </label>
        <button
          className="member"
          type="button"
          onClick={() => setTasteOpen(true)}
        >
          {compact ? 'You' : 'Your taste'}
        </button>
        <a className="member" href="/studio">
          {compact ? 'Studio' : 'For creators'}
        </a>
        <button
          className="member membership"
          type="button"
          onClick={() => membershipRef.current?.showModal()}
        >
          Membership
        </button>
      </header>

      <main ref={mainRef}>
        {content}
        <footer>
          Sample creators are invented examples and are marked sample. Real
          creators confirm that their work is theirs. Listening and looking stay
          free.
        </footer>
      </main>

      <aside className="player glass" aria-label="Player">
        <button
          className="now"
          type="button"
          onClick={() => {
            if (song) openWork(song)
          }}
          disabled={!song}
        >
          {song ? (
            <>
              <span className="disc">
                <WorkPicture work={song} eager />
              </span>
              <span className="words">
                <span className="name">{song.title}</span>
                <span className="kind">{song.creator.name}</span>
              </span>
            </>
          ) : (
            <span className="words">
              <span className="kind">Pick a song to play</span>
            </span>
          )}
        </button>
        <div className="keys">
          <HeartButton
            work={song}
            liked={song ? liked.has(song.id) : false}
            onLike={onLike}
          />
          <button
            className="key skip"
            type="button"
            onClick={() => advance(-1, true)}
            aria-label="Previous song"
          >
            <Icon name="skip-back-fill" />
          </button>
          <button
            className="key go"
            type="button"
            onClick={() => {
              const first = catalogue.songs[0]
              if (first) playWork(first)
            }}
            aria-label={playing ? 'Pause' : 'Play'}
          >
            <Icon name={playing ? 'pause-fill' : 'play-fill'} />
          </button>
          <button
            className="key skip"
            type="button"
            onClick={() => advance(1, true)}
            aria-label="Next song"
          >
            <Icon name="skip-forward-fill" />
          </button>
        </div>
        <div className="time">
          <span>{clock(position)}</span>
          <input
            className="seek"
            type="range"
            min="0"
            max={seekMax}
            step="1"
            value={Math.min(position, seekMax)}
            aria-label="Position in the song"
            style={{ '--at': seekPercent } as CSSProperties}
            onChange={(event) => {
              const value = Number(event.target.value)
              if (audioRef.current) audioRef.current.currentTime = value
              setPosition(value)
            }}
          />
          <span>{clock(song?.seconds ?? 0)}</span>
        </div>
        <span
          className="hair"
          style={{ '--at': seekPercent } as CSSProperties}
        />
        <audio
          ref={audioRef}
          preload="metadata"
          src={song?.audio}
          onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
          onEnded={handleEnded}
        />
      </aside>

      <dialog
        id="detail"
        className="glass"
        aria-label="Work"
        ref={detailRef}
        onClose={() => setDetailId(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close()
        }}
      >
        <button
          className="close"
          type="button"
          aria-label="Close"
          onClick={() => detailRef.current?.close()}
        >
          <Icon name="x" />
        </button>
        <div className="sheet">
          {detailWork ? (
            <>
              <div className="big">
                {detailWork.video ? (
                  <video
                    controls
                    poster={detailWork.image}
                    src={detailWork.video}
                    onPlay={() =>
                      send(detailWork.creator.id, detailWork.id, 'play')
                    }
                    onEnded={() =>
                      send(detailWork.creator.id, detailWork.id, 'finish')
                    }
                  />
                ) : detailWork.image ? (
                  <img
                    src={detailWork.image}
                    alt={detailWork.title}
                    style={{
                      aspectRatio: String(detailWork.width / detailWork.height),
                      objectPosition: detailWork.focus,
                    }}
                  />
                ) : (
                  <span
                    className="fallback big-fallback"
                    style={{
                      background: `linear-gradient(140deg, ${detailWork.tone}, #141417 82%)`,
                    }}
                  >
                    <span>{detailWork.title}</span>
                  </span>
                )}
              </div>
              <div className="inside">
                <h2>{detailWork.title}</h2>
                <p className="by">
                  {detailWork.creator.name}{' '}
                  <span>{kindLine(detailWork.creator)}</span>
                </p>
                <p className="about">{detailWork.creator.about}</p>
                <p className="why">{detailReason}</p>
                <div className="actions">
                  {detailWork.audio ? (
                    <button
                      className="main-action"
                      type="button"
                      onClick={() => playWork(detailWork)}
                    >
                      <Icon
                        name={
                          playing && song?.id === detailWork.id
                            ? 'pause-fill'
                            : 'play-fill'
                        }
                      />
                      {playing && song?.id === detailWork.id ? 'Pause' : 'Play'}
                    </button>
                  ) : null}
                  <HeartButton
                    work={detailWork}
                    liked={liked.has(detailWork.id)}
                    onLike={onLike}
                  />
                </div>
                <h3>Close to this</h3>
                <div className="near">
                  {near.map((creator) => {
                    const work = creator.works[0]
                    return (
                      <button
                        key={creator.id}
                        type="button"
                        onClick={() => openWork(work)}
                      >
                        <span className="view">
                          <WorkPicture work={work} />
                        </span>
                        <span className="name">{creator.name}</span>
                      </button>
                    )
                  })}
                </div>
                <p className="credit">
                  {detailWork.creator.sample ? (
                    <>
                      Sample creator. Picture by {detailWork.pictureBy},{' '}
                      <a
                        href={detailWork.pictureUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Unsplash
                      </a>
                      .
                    </>
                  ) : (
                    <>
                      Real creator. Uploaded by {detailWork.creator.name}, who
                      confirmed this work is theirs.
                    </>
                  )}
                </p>
              </div>
            </>
          ) : null}
        </div>
      </dialog>

      <dialog
        id="membership"
        className="glass"
        aria-label="Membership"
        ref={membershipRef}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close()
        }}
      >
        <div className="price">₦1,000</div>
        <p>Each month. Listening and looking stay free for everyone.</p>
        <button
          className="plain"
          type="button"
          onClick={() => membershipRef.current?.close()}
        >
          Close
        </button>
      </dialog>

      {tasteOpen ? (
        <TasteDialog
          interests={interests}
          onClose={() => setTasteOpen(false)}
          onSave={(next) => {
            setInterestsMutation(next).catch(() => undefined)
          }}
          onSignOut={() => {
            setTasteOpen(false)
            signOut({ redirectUrl: '/' })
          }}
        />
      ) : null}
    </>
  )
}

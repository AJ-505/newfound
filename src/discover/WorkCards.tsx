import type { ReactNode } from 'react'
import { isSong } from '#/catalogue/catalogue'
import type { Creator, PlacedWork, Song, Work } from '#/catalogue/catalogue'
import { clock } from '#/player/clock'
import type { Pick } from '#/taste/recommend'
import { kindLine, rowGroups } from './present'

export const songCredit = (work: Work) =>
  work.sample && work.songTitle
    ? `Song: ${work.songTitle} by ${work.songArtist}, ${work.songLicence}`
    : null
import type { becauseSectionView } from './present'

export function Icon({ name }: { name: string }) {
  return (
    <svg className="icon" aria-hidden="true">
      <use href={`#i-${name}`} />
    </svg>
  )
}

export function WorkPicture({
  work,
  eager = false,
}: {
  work: Work
  eager?: boolean
}) {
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

export function HeartButton({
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

export interface CardActions {
  liked: Set<string>
  onLike: (work: PlacedWork) => void
  onOpen: (work: PlacedWork) => void
  onPlay: (work: PlacedWork) => void
}

export function SongCard({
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
          {songCredit(work) ? (
            <span className="kind song-credit">{songCredit(work)}</span>
          ) : null}
        </button>
      </div>
    </article>
  )
}

export function Piece({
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

export function PieceRows({
  pieces,
  targets,
  actions,
}: {
  pieces: readonly PlacedWork[]
  targets: readonly number[]
  actions: CardActions
}) {
  const groups = rowGroups(pieces, targets)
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

export function PersonRow({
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

export function TrackRow({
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
        {songCredit(work) ? (
          <span className="kind song-credit">{songCredit(work)}</span>
        ) : null}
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

export function Slice({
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

export function Section({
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

export function BecauseBlock({
  view,
  actions,
  small,
}: {
  view: NonNullable<ReturnType<typeof becauseSectionView>>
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

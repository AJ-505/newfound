import { useEffect, useMemo, useRef } from 'react'
import type { TouchEvent } from 'react'
import type { Creator, PlacedWork } from '#/catalogue/catalogue'
import { Report } from '#/safety/Report'
import type { Action } from '#/taste/response'
import { kindLine } from './present'
import { HeartButton, Icon, WorkPicture } from './WorkCards'
import type { CardActions } from './WorkCards'

export function WorkDialog({
  work,
  gallery,
  reason,
  near,
  playing,
  actions,
  onClose,
  onCreator,
  onSelect,
  onWatch,
}: {
  work: PlacedWork | null
  gallery: readonly PlacedWork[]
  reason: string
  near: readonly Creator[]
  playing: boolean
  actions: CardActions
  onClose: () => void
  onCreator: (creatorId: string) => void
  onSelect: (work: PlacedWork) => void
  onWatch: (work: PlacedWork, action: Action) => void
}) {
  const ref = useRef<HTMLDialogElement | null>(null)
  const stripRef = useRef<HTMLDivElement | null>(null)
  const touchX = useRef<number | null>(null)
  const workId = work?.id
  const list = useMemo(
    () =>
      work && gallery.some((item) => item.id === work.id)
        ? gallery
        : work
          ? [work]
          : [],
    [gallery, work],
  )
  const index = work
    ? Math.max(
        0,
        list.findIndex((item) => item.id === work.id),
      )
    : -1
  const many = list.length > 1

  const step = (by: number) => {
    if (!work || !many) return
    const next = list[(index + by + list.length) % list.length]
    if (next) onSelect(next)
  }

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (workId && !dialog.open) dialog.showModal()
    if (!workId && dialog.open) dialog.close()
    if (workId) dialog.scrollTop = 0
  }, [workId])

  useEffect(() => {
    if (!workId || !many) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      const nextIndex =
        (index + (event.key === 'ArrowLeft' ? -1 : 1) + list.length) %
        list.length
      const next = list[nextIndex]
      if (next) onSelect(next)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, list, many, onSelect, workId])

  useEffect(() => {
    const active = stripRef.current?.querySelector<HTMLElement>(
      '[aria-current="true"]',
    )
    active?.scrollIntoView({
      block: 'nearest',
      inline: 'center',
      behavior: 'smooth',
    })
  }, [workId])

  const onTouchStart = (event: TouchEvent) => {
    touchX.current = event.touches[0]?.clientX ?? null
  }

  const onTouchEnd = (event: TouchEvent) => {
    const start = touchX.current
    touchX.current = null
    if (start === null || !many) return
    const end = event.changedTouches[0]?.clientX ?? start
    const delta = end - start
    if (Math.abs(delta) < 48) return
    step(delta < 0 ? 1 : -1)
  }

  return (
    <dialog
      id="detail"
      className="glass"
      aria-label="Work"
      ref={ref}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close()
      }}
    >
      {work ? (
        <div className="viewer">
          <button
            className="viewer-close"
            type="button"
            aria-label="Close"
            onClick={() => ref.current?.close()}
          >
            <Icon name="x" />
          </button>
          <section
            className="viewer-stage"
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          >
            <div className="viewer-head">
              <span className="viewer-count">
                {index + 1} / {list.length}
              </span>
              <span className="viewer-name">{work.creator.name}</span>
            </div>
            <div className="viewer-media">
              {many ? (
                <button
                  className="viewer-step back"
                  type="button"
                  aria-label="Previous work"
                  onClick={() => step(-1)}
                >
                  <Icon name="arrow-right" />
                </button>
              ) : null}
              {work.video ? (
                <video
                  controls
                  poster={work.image}
                  src={work.video}
                  onPlay={() => onWatch(work, 'play')}
                  onEnded={() => onWatch(work, 'finish')}
                />
              ) : work.image ? (
                <img
                  src={work.image}
                  alt={work.title}
                  style={{ objectPosition: work.focus }}
                />
              ) : (
                <span
                  className="fallback viewer-fallback"
                  style={{
                    background: `linear-gradient(140deg, ${work.tone}, #141417 82%)`,
                  }}
                >
                  <span>{work.title}</span>
                </span>
              )}
              {many ? (
                <button
                  className="viewer-step forward"
                  type="button"
                  aria-label="Next work"
                  onClick={() => step(1)}
                >
                  <Icon name="arrow-right" />
                </button>
              ) : null}
            </div>
            {many ? (
              <div className="viewer-strip" ref={stripRef}>
                {list.map((item, position) => (
                  <button
                    key={item.id}
                    className="viewer-thumb"
                    type="button"
                    aria-label={`Open ${item.title}`}
                    aria-current={position === index ? 'true' : undefined}
                    onClick={() => onSelect(item)}
                  >
                    <WorkPicture work={item} />
                  </button>
                ))}
              </div>
            ) : null}
          </section>
          <aside className="viewer-info">
            <p className="viewer-kicker">{kindLine(work.creator)}</p>
            <h2>{work.title}</h2>
            <p className="by">
              <button
                className="to-creator"
                type="button"
                onClick={() => onCreator(work.creator.id)}
              >
                {work.creator.name}
              </button>
            </p>
            <p className="about">{work.creator.about}</p>
            <p className="why">{reason}</p>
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
              ) : null}
              <HeartButton
                work={work}
                liked={actions.liked.has(work.id)}
                onLike={actions.onLike}
              />
            </div>
            <h3>Close to this</h3>
            <div className="near">
              {near.map((creator) => {
                const first = creator.works[0]
                return (
                  <button
                    key={creator.id}
                    type="button"
                    onClick={() => actions.onOpen(first)}
                  >
                    <span className="view">
                      <WorkPicture work={first} />
                    </span>
                    <span className="name">{creator.name}</span>
                  </button>
                )
              })}
            </div>
            <p className="credit">
              {work.creator.sample ? (
                <>
                  Sample creator. Picture by {work.pictureBy},{' '}
                  <a href={work.pictureUrl} target="_blank" rel="noreferrer">
                    Unsplash
                  </a>
                  .
                  {work.audio && work.songTitle ? (
                    <>
                      {' '}
                      Song: &ldquo;{work.songTitle}&rdquo; by {work.songArtist}{' '}
                      ({work.songCountry}), {work.songLicence}. Cut and faded
                      for this preview.{' '}
                      <a href={work.songUrl} target="_blank" rel="noreferrer">
                        Original
                      </a>{' '}
                      ·{' '}
                      <a
                        href={work.songLicenceUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Licence
                      </a>
                      .
                    </>
                  ) : null}
                </>
              ) : (
                <>
                  Real creator. Uploaded by {work.creator.name}, who confirmed
                  this work is theirs.
                </>
              )}
            </p>
            {work.creator.sample ? null : (
              <Report key={work.id} target={{ workId: work.id }} />
            )}
          </aside>
        </div>
      ) : null}
    </dialog>
  )
}

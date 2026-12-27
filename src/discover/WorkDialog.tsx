import { useEffect, useRef } from 'react'
import type { Creator, PlacedWork } from '#/catalogue/catalogue'
import { Report } from '#/safety/Report'
import type { Action } from '#/taste/response'
import { kindLine } from './present'
import { HeartButton, Icon, WorkPicture } from './WorkCards'
import type { CardActions } from './WorkCards'

export function WorkDialog({
  work,
  reason,
  near,
  playing,
  actions,
  onClose,
  onCreator,
  onWatch,
}: {
  work: PlacedWork | null
  reason: string
  near: readonly Creator[]
  playing: boolean
  actions: CardActions
  onClose: () => void
  onCreator: (creatorId: string) => void
  onWatch: (work: PlacedWork, action: Action) => void
}) {
  const ref = useRef<HTMLDialogElement | null>(null)
  const workId = work?.id

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (workId && !dialog.open) dialog.showModal()
    if (!workId && dialog.open) dialog.close()
    if (workId) dialog.scrollTop = 0
  }, [workId])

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
      <button
        className="close"
        type="button"
        aria-label="Close"
        onClick={() => ref.current?.close()}
      >
        <Icon name="x" />
      </button>
      <div className="sheet">
        {work ? (
          <>
            <div className="big">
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
                  style={{
                    aspectRatio: String(work.width / work.height),
                    objectPosition: work.focus,
                  }}
                />
              ) : (
                <span
                  className="fallback big-fallback"
                  style={{
                    background: `linear-gradient(140deg, ${work.tone}, #141417 82%)`,
                  }}
                >
                  <span>{work.title}</span>
                </span>
              )}
            </div>
            <div className="inside">
              <h2>{work.title}</h2>
              <p className="by">
                <button
                  className="to-creator"
                  type="button"
                  onClick={() => onCreator(work.creator.id)}
                >
                  {work.creator.name}
                </button>{' '}
                <span>{kindLine(work.creator)}</span>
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
                        Song: &ldquo;{work.songTitle}&rdquo; by{' '}
                        {work.songArtist} ({work.songCountry}),{' '}
                        {work.songLicence}. Cut and faded for this preview.{' '}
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
            </div>
          </>
        ) : null}
      </div>
    </dialog>
  )
}

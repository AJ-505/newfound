import type { CSSProperties } from 'react'
import { PREMIUM_MONTHLY, showNaira } from '../../convex/money'
import { Icon, WorkPicture, songCredit } from '#/discover/WorkCards'
import { clock } from './clock'
import { usePlayer } from './context'

function AdBreak() {
  const player = usePlayer()
  if (!player.ad) return null
  const { featured } = player
  return (
    <aside className="ad-break glass" aria-live="polite" aria-label="Ad">
      <div className="ad-head">
        <span className="ad-kicker">Ad · {player.adLeft}s</span>
        <span className="ad-skip">Your song starts again after this</span>
      </div>
      <div className="ad-body">
        <div className="ad-offer">
          <p className="ad-title">Go Premium. Hear no ads.</p>
          <p className="ad-text">
            {showNaira(PREMIUM_MONTHLY)} a month. Cancel at any time.
          </p>
          <button
            className="main-action"
            type="button"
            onClick={player.openPremium}
          >
            Go Premium
          </button>
        </div>
        {featured ? (
          <a
            className="ad-creator"
            href={`/?creator=${encodeURIComponent(featured.creator.id)}`}
          >
            <span className="ad-creator-art">
              <WorkPicture work={featured} />
            </span>
            <span className="ad-creator-words">
              <span className="ad-kicker">Creator spotlight</span>
              <span className="name">{featured.creator.name}</span>
              <span className="kind">
                {featured.title}
                {featured.sample ? ' · sample' : ''}
              </span>
            </span>
          </a>
        ) : null}
      </div>
    </aside>
  )
}

function QueuePanel() {
  const player = usePlayer()
  if (!player.queueOpen) return null
  return (
    <aside className="queue glass" aria-label="Queue">
      <div className="queue-head">
        <span>Up next</span>
        <button
          type="button"
          aria-label="Close queue"
          onClick={() => player.setQueueOpen(false)}
        >
          <Icon name="x" />
        </button>
      </div>
      {player.queue.length === 0 ? (
        <p className="queue-empty">Nothing else is in the queue yet.</p>
      ) : (
        <ol className="queue-list">
          {player.queue.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => player.toggle(item)}>
                <span className="queue-art">
                  <WorkPicture work={item} />
                </span>
                <span className="queue-words">
                  <span className="name">{item.title}</span>
                  <span className="kind">{item.creator.name}</span>
                </span>
                <span className="queue-time">{clock(item.seconds)}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </aside>
  )
}

export function PlayerBar() {
  const player = usePlayer()
  const { song, playing, position, premium } = player
  if (!song) return null
  const seekMax = Math.max(song.seconds, 1)
  const seekPercent = `${Math.min(100, (position / seekMax) * 100).toFixed(2)}%`

  return (
    <>
      <AdBreak />
      <QueuePanel />
      <aside className="player glass" aria-label="Player">
        <div className="now">
          <span className="disc">
            <WorkPicture work={song} eager />
          </span>
          <span className="words">
            <span className="name">{song.title}</span>
            <span className="kind">{song.creator.name}</span>
            {songCredit(song) ? (
              <span className="kind song-credit">{songCredit(song)}</span>
            ) : null}
          </span>
        </div>
        <div className="keys">
          <button
            className="key skip"
            type="button"
            onClick={() => player.skip(-1)}
            aria-label="Previous song"
          >
            <Icon name="skip-back-fill" />
          </button>
          <button
            className="key go"
            type="button"
            onClick={player.playOrPause}
            aria-label={playing ? 'Pause' : 'Play'}
          >
            <Icon name={playing ? 'pause-fill' : 'play-fill'} />
          </button>
          <button
            className="key skip"
            type="button"
            onClick={() => player.skip(1)}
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
            onChange={(event) => player.seek(Number(event.target.value))}
          />
          <span>{clock(song.seconds)}</span>
        </div>
        <div className="bar-tools">
          {premium === true ? (
            <span className="bar-premium">Premium</span>
          ) : (
            <button
              className="bar-upgrade"
              type="button"
              onClick={player.openPremium}
            >
              Go Premium
            </button>
          )}
          <button
            className="bar-queue"
            type="button"
            aria-expanded={player.queueOpen}
            onClick={() => player.setQueueOpen(!player.queueOpen)}
          >
            Queue
            <span>{player.queue.length}</span>
          </button>
        </div>
        <span
          className="hair"
          style={{ '--at': seekPercent } as CSSProperties}
        />
      </aside>
    </>
  )
}

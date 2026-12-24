import type { CSSProperties, RefObject } from 'react'
import type { PlacedWork } from '#/catalogue/catalogue'
import { HeartButton, Icon, WorkPicture } from '#/discover/WorkCards'
import { clock } from './clock'
import type { Player } from './usePlayer'

export function PlayerBar({
  audioRef,
  player,
  liked,
  onLike,
  onOpen,
}: {
  audioRef: RefObject<HTMLAudioElement | null>
  player: Player
  liked: ReadonlySet<string>
  onLike: (work: PlacedWork) => void
  onOpen: (work: PlacedWork) => void
}) {
  const { song, playing, position } = player
  const seekMax = Math.max(song?.seconds ?? 1, 1)
  const seekPercent = `${Math.min(100, (position / seekMax) * 100).toFixed(2)}%`

  return (
    <aside className="player glass" aria-label="Player">
      <button
        className="now"
        type="button"
        onClick={() => {
          if (song) onOpen(song)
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
        <span>{clock(song?.seconds ?? 0)}</span>
      </div>
      <span className="hair" style={{ '--at': seekPercent } as CSSProperties} />
      <audio
        ref={audioRef}
        preload="metadata"
        src={song?.audio}
        onTimeUpdate={(event) => player.moveTo(event.currentTarget.currentTime)}
        onEnded={player.finish}
      />
    </aside>
  )
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import type { Song } from '#/catalogue/catalogue'
import { GiftMomentHost } from '#/gifts/GiftMomentHost'
import type { FinishedSong } from '#/gifts/rules'
import { MembershipDialog } from '#/membership/MembershipDialog'
import { responseFor } from '#/taste/response'
import type { Action } from '#/taste/response'
import { isTasteEvent } from '#/taste/taste'
import type { TasteEvent } from '#/taste/taste'
import { AD_SECONDS, shouldBreak } from './adBreak'
import { PlayerContext } from './context'
import type { PlayerValue } from './context'
import { PlayerBar } from './PlayerBar'
import { after, neighbour } from './queue'

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [songs, setSongsState] = useState<readonly Song[]>([])
  const [song, setSong] = useState<Song | null>(null)
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [queueOpen, setQueueOpen] = useState(false)
  const [premiumOpen, setPremiumOpen] = useState(false)
  const [ad, setAd] = useState(false)
  const [adLeft, setAdLeft] = useState(AD_SECONDS)
  const [lastFinished, setLastFinished] = useState<FinishedSong | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const heardRef = useRef(false)
  const startsRef = useRef(0)
  const adRef = useRef(false)
  const premiumQuery = useQuery(api.membership.premium)
  const premium = premiumQuery
  const premiumRef = useRef(premium !== false)
  const viewer = useQuery(api.discover.viewer)
  const record = useMutation(api.events.record)
  const eventsRef = useRef<TasteEvent[]>([])

  useEffect(() => {
    premiumRef.current = premium !== false
  }, [premium])

  useEffect(() => {
    if (!viewer) return
    eventsRef.current = viewer.events
      .map((event) => ({ ...event, workId: event.workId ?? '' }))
      .filter(isTasteEvent)
  }, [viewer])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !song) return
    if (playing) audio.play().catch(() => setPlaying(false))
    else audio.pause()
  }, [song, playing])

  useEffect(() => {
    if (!ad) return
    const timer = window.setTimeout(() => {
      if (adLeft <= 1) {
        adRef.current = false
        setAd(false)
        setAdLeft(0)
        setPlaying(true)
      } else {
        setAdLeft(adLeft - 1)
      }
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [ad, adLeft])

  const respond = useCallback(
    (work: Song, action: Action) => {
      const type = responseFor(work, action, eventsRef.current, Date.now())
      record({
        creatorId: work.creator.id,
        workId: work.id,
        type,
      }).catch(() => undefined)
    },
    [record],
  )

  const start = useCallback(
    (next: Song | undefined) => {
      if (!next || adRef.current) return
      if (next.id === song?.id && audioRef.current) {
        audioRef.current.currentTime = 0
      }
      heardRef.current = false
      startsRef.current += 1
      respond(next, 'play')
      setSong(next)
      setPosition(0)
      setQueueOpen(false)
      if (shouldBreak(startsRef.current, premiumRef.current)) {
        adRef.current = true
        setAd(true)
        setAdLeft(AD_SECONDS)
        setPlaying(false)
        return
      }
      setPlaying(true)
    },
    [respond, song],
  )

  const toggle = useCallback(
    (work: Song) => {
      if (adRef.current) return
      if (work.id === song?.id) setPlaying((current) => !current)
      else start(work)
    },
    [song, start],
  )

  const skip = useCallback(
    (direction: 1 | -1) => {
      if (adRef.current) return
      if (song && !heardRef.current) respond(song, 'skip')
      start(neighbour(songs, song, direction))
    },
    [respond, song, songs, start],
  )

  const finish = useCallback(() => {
    if (!song) return
    heardRef.current = true
    respond(song, 'finish')
    setLastFinished({
      creatorId: song.creator.id,
      creatorName: song.creator.name,
      workId: song.id,
      workTitle: song.title,
      at: Date.now(),
      sample: song.creator.sample === true,
    })
    start(neighbour(songs, song, 1))
  }, [respond, song, songs, start])

  const playOrPause = useCallback(() => {
    if (adRef.current) return
    const next = song ?? songs[0]
    if (next) toggle(next)
  }, [song, songs, toggle])

  const seek = useCallback((seconds: number) => {
    if (audioRef.current) audioRef.current.currentTime = seconds
    setPosition(seconds)
  }, [])

  const setSongs = useCallback((next: readonly Song[]) => {
    setSongsState(next)
  }, [])

  const openPremium = useCallback(() => setPremiumOpen(true), [])

  const skipRef = useRef(skip)
  const seekRef = useRef(seek)
  const playRef = useRef(playOrPause)

  useEffect(() => {
    skipRef.current = skip
    seekRef.current = seek
    playRef.current = playOrPause
  }, [skip, seek, playOrPause])

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator))
      return
    const session = navigator.mediaSession
    if (!song) {
      session.metadata = null
      session.playbackState = 'none'
      return
    }
    session.metadata = new MediaMetadata({
      title: song.title,
      artist: song.creator.name,
      album: 'Newfound',
      artwork: song.image
        ? [
            {
              src: new URL(song.image, window.location.origin).href,
              sizes: '512x512',
            },
          ]
        : [],
    })
    session.playbackState = playing ? 'playing' : 'paused'
  }, [song, playing])

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator))
      return
    const session = navigator.mediaSession
    const set = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null,
    ) => {
      try {
        session.setActionHandler(action, handler)
      } catch {
        return
      }
    }
    set('play', () => {
      if (!adRef.current) playRef.current()
    })
    set('pause', () => setPlaying(false))
    set('previoustrack', () => skipRef.current(-1))
    set('nexttrack', () => skipRef.current(1))
    set('seekto', (details) => {
      if (details.seekTime !== undefined) seekRef.current(details.seekTime)
    })
    return () => {
      for (const action of [
        'play',
        'pause',
        'previoustrack',
        'nexttrack',
        'seekto',
      ] as const) {
        set(action, null)
      }
    }
  }, [])

  useEffect(() => {
    if (
      !song ||
      typeof navigator === 'undefined' ||
      !('mediaSession' in navigator)
    )
      return
    const duration = Math.max(song.seconds, 1)
    try {
      navigator.mediaSession.setPositionState({
        duration,
        position: Math.min(position, duration),
        playbackRate: 1,
      })
    } catch {
      return
    }
  }, [song, position])

  const queue = useMemo(() => after(songs, song), [songs, song])
  const featured = useMemo(() => {
    const others = songs.filter((item) => item.id !== song?.id)
    return (
      others.find((item) => !item.sample) ??
      songs.find((item) => item.id !== song?.id) ??
      null
    )
  }, [songs, song])

  const value: PlayerValue = {
    song,
    playing,
    position,
    songs,
    queue,
    queueOpen,
    premium,
    ad,
    adLeft,
    featured,
    lastFinished,
    setSongs,
    toggle,
    skip,
    seek,
    setPosition,
    finish,
    playOrPause,
    setQueueOpen,
    openPremium,
  }

  return (
    <PlayerContext.Provider value={value}>
      <GiftMomentHost>
        {children}
        <audio
          ref={audioRef}
          preload="metadata"
          src={song?.audio}
          onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
          onEnded={finish}
        />
        <PlayerBar />
        {premiumOpen ? (
          <MembershipDialog onClose={() => setPremiumOpen(false)} />
        ) : null}
      </GiftMomentHost>
    </PlayerContext.Provider>
  )
}

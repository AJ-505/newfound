import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { PlacedWork, Song } from '#/catalogue/catalogue'
import type { Action } from '#/taste/response'
import { neighbour } from './queue'

export type Player = ReturnType<typeof usePlayer>

export function usePlayer(
  audioRef: RefObject<HTMLAudioElement | null>,
  songs: readonly Song[],
  respond: (work: PlacedWork, action: Action) => void,
) {
  const heardRef = useRef(false)
  const [song, setSong] = useState<Song | null>(null)
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)

  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !song) return
    if (playing) audio.play().catch(() => setPlaying(false))
    else audio.pause()
  }, [audioRef, playing, song])

  const start = (next: Song | undefined) => {
    if (!next) return
    if (next.id === song?.id && audioRef.current) {
      audioRef.current.currentTime = 0
      audioRef.current.play().catch(() => setPlaying(false))
    }
    heardRef.current = false
    setSong(next)
    setPosition(0)
    setPlaying(true)
    respond(next, 'play')
  }

  const toggle = (work: Song) => {
    if (work.id === song?.id) setPlaying((current) => !current)
    else start(work)
  }

  const skip = (direction: 1 | -1) => {
    if (song && !heardRef.current) respond(song, 'skip')
    start(neighbour(songs, song, direction))
  }

  return {
    song,
    playing,
    position,
    toggle,
    skip,
    moveTo: setPosition,
    playOrPause: () => {
      const next = song ?? songs[0]
      if (next) toggle(next)
    },
    seek: (seconds: number) => {
      if (audioRef.current) audioRef.current.currentTime = seconds
      setPosition(seconds)
    },
    finish: () => {
      if (!song) return
      heardRef.current = true
      respond(song, 'finish')
      start(neighbour(songs, song, 1))
    },
  }
}

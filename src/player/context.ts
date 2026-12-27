import { createContext, useContext } from 'react'
import type { Song } from '#/catalogue/catalogue'
import type { FinishedSong } from '#/gifts/rules'

export interface PlayerValue {
  song: Song | null
  playing: boolean
  position: number
  songs: readonly Song[]
  queue: readonly Song[]
  queueOpen: boolean
  premium: boolean | undefined
  ad: boolean
  adLeft: number
  featured: Song | null
  lastFinished: FinishedSong | null
  setSongs: (songs: readonly Song[]) => void
  toggle: (work: Song) => void
  skip: (direction: 1 | -1) => void
  seek: (seconds: number) => void
  setPosition: (seconds: number) => void
  finish: () => void
  playOrPause: () => void
  setQueueOpen: (open: boolean) => void
  openPremium: () => void
}

export const PlayerContext = createContext<PlayerValue | null>(null)

export function usePlayer() {
  const value = useContext(PlayerContext)
  if (!value) throw new Error('usePlayer needs PlayerProvider')
  return value
}

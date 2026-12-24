import type { Song } from '#/catalogue/catalogue'

export function neighbour(
  songs: readonly Song[],
  current: Song | null,
  direction: 1 | -1,
): Song | undefined {
  if (songs.length === 0) return undefined
  const index = songs.findIndex((song) => song.id === current?.id)
  if (index < 0) return direction === 1 ? songs[0] : songs.at(-1)
  return songs[(index + direction + songs.length) % songs.length]
}

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024
export const MAX_AUDIO_BYTES = 15 * 1024 * 1024
export const MAX_VIDEO_BYTES = 20 * 1024 * 1024

export const MAX_WORKS = 40
export const MAX_OPEN_REMOVALS = 300
export const MAX_STARTED_PAYMENTS = 20
export const CONTEXT_CREDITS_CAP = 20000

export const LIMITS = {
  name: 80,
  place: 60,
  about: 600,
  language: 40,
  title: 120,
  what: 300,
  details: 1000,
  contact: 120,
  forName: 60,
  greeting: 300,
} as const

export const WORK_KINDS = ['picture', 'song', 'film'] as const
export type WorkKind = (typeof WORK_KINDS)[number]

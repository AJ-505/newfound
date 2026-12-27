import { createContext, useContext } from 'react'
import type { GiftCard } from './rules'

export interface GiftMomentsValue {
  card: GiftCard | null
  toast: string
  promptsEnabled: boolean
  premium: boolean
  setPromptsEnabled: (on: boolean) => void
  sendGift: () => void
  notNow: () => void
  quiet: () => void
  muteCreator: () => void
  optOut: () => void
  dismiss: () => void
}

export const GiftMomentsContext = createContext<GiftMomentsValue | null>(null)

export function useGiftMomentsValue() {
  const value = useContext(GiftMomentsContext)
  if (!value) throw new Error('Gift moments need GiftMomentHost')
  return value
}

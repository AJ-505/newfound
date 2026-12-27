import type { ReactNode } from 'react'
import { GiftMomentsContext } from './context'
import { GiftMomentCard } from './GiftMomentCard'
import { useGiftMoments } from './useGiftMoments'

export function GiftMomentHost({ children }: { children: ReactNode }) {
  const value = useGiftMoments()
  const card = value.card ? (
    <GiftMomentCard
      card={value.card}
      premium={value.premium}
      onSend={value.sendGift}
      onNotNow={value.notNow}
      onQuiet={value.quiet}
      onMute={value.muteCreator}
      onOptOut={value.optOut}
    />
  ) : null
  return (
    <GiftMomentsContext.Provider value={value}>
      {value.premium ? card : null}
      {children}
      {value.premium ? null : card}
      {value.toast ? (
        <p className="gift-toast glass" role="status">
          {value.toast}
        </p>
      ) : null}
    </GiftMomentsContext.Provider>
  )
}

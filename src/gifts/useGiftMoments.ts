import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@clerk/tanstack-react-start'
import { useNavigate } from '@tanstack/react-router'
import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { GIFT_RULES } from '../../convex/giftRules'
import { usePlayer } from '#/player/context'
import type { GiftMomentsValue } from './context'
import { TOASTS } from './copy'
import {
  evaluateFinish,
  localHourOf,
  noteMuteCreator,
  noteNotNow,
  noteOptOut,
  noteQuiet,
  setOptedOut,
  syncGifts,
} from './rules'
import type { GiftCard, GiftState, SessionFinish } from './rules'
import { loadState, saveState } from './store'

function storageOf(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

export function useGiftMoments(): GiftMomentsValue {
  const { userId } = useAuth()
  const viewer = useQuery(api.discover.viewer)
  const premium = useQuery(api.membership.premium)
  const player = usePlayer()
  const navigate = useNavigate()
  const [card, setCard] = useState<GiftCard | null>(null)
  const [toast, setToast] = useState('')
  const [optedOut, setOptedOutUi] = useState(true)
  const stateRef = useRef<GiftState | null>(null)
  const loadedForRef = useRef<string | null>(null)
  const sessionRef = useRef<SessionFinish[]>([])
  const promptedRef = useRef(false)
  const finishRef = useRef<unknown>(null)
  const toastTimer = useRef<number | null>(null)

  useEffect(() => {
    if (!userId || !viewer) return
    const storage = storageOf()
    if (loadedForRef.current !== userId) {
      loadedForRef.current = userId
      stateRef.current = loadState(storage, userId, Date.now())
      promptedRef.current = false
      sessionRef.current = []
    }
    const current = stateRef.current
    if (!current) {
      queueMicrotask(() => setOptedOutUi(true))
      return
    }
    const synced = syncGifts(current, viewer.gifts, Date.now())
    if (synced.newGift) {
      stateRef.current = synced.state
      saveState(storage, userId, synced.state)
    }
    const next = synced.newGift ? synced.state.optedOut : current.optedOut
    queueMicrotask(() => {
      if (synced.newGift) setCard(null)
      setOptedOutUi(next)
    })
  }, [userId, viewer])

  useEffect(() => {
    const finished = player.lastFinished
    if (!finished || finishRef.current === finished) return
    finishRef.current = finished
    sessionRef.current = [
      ...sessionRef.current.slice(-(500 - 1)),
      {
        creatorId: finished.creatorId,
        workId: finished.workId,
        at: finished.at,
      },
    ]
    const current = stateRef.current
    if (!current || !viewer || !userId) return
    const result = evaluateFinish({
      state: current,
      events: viewer.events,
      session: sessionRef.current,
      finished,
      premium,
      ownCreatorId: viewer.ownCreatorId,
      invitedThisSession: promptedRef.current,
      localHour: localHourOf(finished.at),
      ad: player.ad,
    })
    stateRef.current = result.state
    saveState(storageOf(), userId, result.state)
    if (result.card) {
      promptedRef.current = true
      queueMicrotask(() => setCard(result.card))
    }
  }, [player.lastFinished, player.ad, premium, userId, viewer])

  useEffect(() => {
    if (!card) return
    const timer = window.setTimeout(
      () => setCard(null),
      GIFT_RULES.cardVisibleMs,
    )
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setCard(null)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKey)
    }
  }, [card])

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    },
    [],
  )

  const showToast = (text: string) => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    setToast(text)
    toastTimer.current = window.setTimeout(() => setToast(''), 4000)
  }

  const commit = (next: GiftState) => {
    stateRef.current = next
    if (userId) saveState(storageOf(), userId, next)
    setOptedOutUi(next.optedOut)
  }

  return {
    card,
    toast,
    promptsEnabled: !optedOut,
    premium: premium === true,
    setPromptsEnabled: (on: boolean) => {
      if (premium === true) return
      const current = stateRef.current
      if (!current) return
      commit(setOptedOut(current, !on))
    },
    sendGift: () => {
      if (!card) return
      const creatorId = card.creatorId
      setCard(null)
      void navigate({ to: '/', search: { creator: creatorId, gift: '1' } })
    },
    notNow: () => {
      const current = stateRef.current
      if (current && card) {
        commit(noteNotNow(current, card.creatorId, Date.now()))
      }
      setCard(null)
    },
    quiet: () => {
      const current = stateRef.current
      if (current) commit(noteQuiet(current, Date.now()))
      setCard(null)
      showToast(TOASTS.quiet)
    },
    muteCreator: () => {
      const current = stateRef.current
      if (current && card) {
        commit(noteMuteCreator(current, card.creatorId))
      }
      setCard(null)
      showToast(TOASTS.mute)
    },
    optOut: () => {
      const current = stateRef.current
      if (current) commit(noteOptOut(current))
      setCard(null)
      showToast(TOASTS.optOut)
    },
    dismiss: () => setCard(null),
  }
}

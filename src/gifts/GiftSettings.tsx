import { useState } from 'react'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { errorText } from '#/shell/errors'
import { useGiftMomentsValue } from './context'
import { SETTINGS } from './copy'
import { badgeFor } from './rules'

export function GiftSettings() {
  const { promptsEnabled, setPromptsEnabled } = useGiftMomentsValue()
  const viewer = useQuery(api.discover.viewer)
  const premium = useQuery(api.membership.premium)
  const withdrawName = useMutation(api.gifts.withdrawName)
  const [confirming, setConfirming] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const gifts = viewer?.gifts ?? []
  const badge = badgeFor(gifts.length)
  const locked = premium === true

  const withdraw = async () => {
    setError('')
    try {
      await withdrawName({})
      setConfirming(false)
      setDone(true)
    } catch (caught) {
      setError(errorText(caught))
    }
  }

  return (
    <section className="studio-card glass">
      <h2>{SETTINGS.heading}</h2>
      {badge ? (
        <p className="studio-seen">
          {badge} · {gifts.length} {gifts.length === 1 ? 'gift' : 'gifts'}
        </p>
      ) : null}
      <div className="actions">
        <button
          className="plain"
          type="button"
          disabled={locked}
          onClick={() => setPromptsEnabled(!promptsEnabled)}
        >
          {SETTINGS.switchLabel(promptsEnabled)}
        </button>
      </div>
      <p className="studio-lead">
        {locked ? SETTINGS.premiumHelper : SETTINGS.helper}
      </p>
      {confirming ? (
        <>
          <p className="studio-about">{SETTINGS.confirm}</p>
          <div className="actions">
            <button
              className="main-action"
              type="button"
              onClick={() => void withdraw()}
            >
              {SETTINGS.confirmYes}
            </button>
            <button
              className="plain"
              type="button"
              onClick={() => setConfirming(false)}
            >
              {SETTINGS.confirmNo}
            </button>
          </div>
        </>
      ) : (
        <div className="actions">
          <button
            className="plain"
            type="button"
            disabled={done}
            onClick={() => {
              setDone(false)
              setConfirming(true)
            }}
          >
            {SETTINGS.withdraw}
          </button>
        </div>
      )}
      {done ? <p className="form-notice">{SETTINGS.done}</p> : null}
      {error ? <p className="form-error">{error}</p> : null}
    </section>
  )
}

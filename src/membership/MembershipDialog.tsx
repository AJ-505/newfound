import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { errorText } from '#/shell/errors'

export function MembershipDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement | null>(null)
  const wanted = useQuery(api.membership.wanted)
  const toggleWanted = useMutation(api.membership.toggleWanted)
  const [error, setError] = useState('')

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  const toggle = async () => {
    setError('')
    try {
      await toggleWanted({})
    } catch (caught) {
      setError(errorText(caught))
    }
  }

  return (
    <dialog
      id="membership"
      className="glass"
      aria-label="Membership"
      ref={ref}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close()
      }}
    >
      <div className="price">₦1,000</div>
      <p>Each month. Listening and looking stay free for everyone.</p>
      <p>
        Memberships are not open yet.{' '}
        {wanted
          ? 'We counted you. You did not pay anything.'
          : 'Tell us if you want one. You do not pay now.'}
      </p>
      {error ? <p className="form-error">{error}</p> : null}
      <div className="dialog-actions">
        <button
          className={wanted ? 'plain' : 'main-action'}
          type="button"
          disabled={wanted === undefined}
          onClick={() => void toggle()}
        >
          {wanted ? 'Do not count me' : 'I want this'}
        </button>
        <button className="plain" type="button" onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  )
}

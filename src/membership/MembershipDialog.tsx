import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useAction, useMutation, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { api } from '../../convex/_generated/api'
import { TestNote } from '#/payments/TestNote'
import { useCheckout } from '#/payments/useCheckout'
import { errorText } from '#/shell/errors'

type Membership = NonNullable<FunctionReturnType<typeof api.membership.mine>>

function Panel({
  words,
  error,
  children,
}: {
  words: ReactNode
  error: string
  children?: ReactNode
}) {
  return (
    <>
      <p>{words}</p>
      {error ? <p className="form-error">{error}</p> : null}
      {children}
    </>
  )
}

function CountMe() {
  const wanted = useQuery(api.membership.wanted)
  const toggleWanted = useMutation(api.membership.toggleWanted)
  const [error, setError] = useState('')
  const toggle = async () => {
    setError('')
    try {
      await toggleWanted({})
    } catch (caught) {
      setError(errorText(caught))
    }
  }
  return (
    <Panel
      words={
        wanted
          ? 'Memberships are not open yet. We counted you. You did not pay anything.'
          : 'Memberships are not open yet. Tell us if you want one. You do not pay now.'
      }
      error={error}
    >
      <button
        className={wanted ? 'plain' : 'main-action'}
        type="button"
        disabled={wanted === undefined}
        onClick={() => void toggle()}
      >
        {wanted ? 'Do not count me' : 'I want this'}
      </button>
    </Panel>
  )
}

function Join({ test }: { test: boolean }) {
  const startMembership = useAction(api.payments.startMembership)
  const { busy, error, pay } = useCheckout(() => startMembership({}))
  return (
    <Panel
      words="Paystack takes ₦1,000 from your card each month. You can stop at any time."
      error={error}
    >
      {test ? <TestNote /> : null}
      <button
        className="main-action"
        type="button"
        disabled={busy}
        onClick={() => void pay()}
      >
        {busy ? 'Opening Paystack…' : 'Become a member'}
      </button>
    </Panel>
  )
}

const STATUS_WORDS: Record<Membership['status'], string> = {
  active: 'You are a member. Paystack takes the next payment by itself.',
  failing:
    'The last payment did not go through. Paystack will try again. Check your card.',
  stopping: 'You stopped your membership. No more payments will be taken.',
}

function Member({ membership }: { membership: Membership }) {
  const stopMembership = useAction(api.membership.stop)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const stop = async () => {
    setBusy(true)
    setError('')
    try {
      await stopMembership({})
    } catch (caught) {
      setError(errorText(caught))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Panel words={STATUS_WORDS[membership.status]} error={error}>
      {membership.status === 'stopping' ? null : (
        <button
          className="plain"
          type="button"
          disabled={busy}
          onClick={() => void stop()}
        >
          {busy ? 'Stopping…' : 'Stop my membership'}
        </button>
      )}
    </Panel>
  )
}

function MembershipState() {
  const mode = useQuery(api.payments.openMode)
  const membership = useQuery(api.membership.mine)
  if (mode === undefined || membership === undefined) return <p>Loading…</p>
  if (mode === null) return <CountMe />
  if (membership) return <Member membership={membership} />
  return <Join test={mode === 'test'} />
}

export function MembershipDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement | null>(null)

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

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
      <MembershipState />
      <div className="dialog-actions">
        <button className="plain" type="button" onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  )
}

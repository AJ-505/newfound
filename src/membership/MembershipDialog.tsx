import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useAction, useMutation, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { api } from '../../convex/_generated/api'
import { PREMIUM_MONTHLY, PREMIUM_YEARLY, showNaira } from '../../convex/money'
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
          ? 'Premium is not open yet. We counted you. You did not pay anything.'
          : 'Premium is not open yet. Tell us if you want it. You do not pay now.'
      }
      error={error}
    >
      <button
        className={wanted ? 'plain' : 'main-action'}
        type="button"
        disabled={wanted === undefined}
        onClick={() => void toggle()}
      >
        {wanted ? 'Do not count me' : 'I want Premium'}
      </button>
    </Panel>
  )
}

function Join({ test }: { test: boolean }) {
  const startMembership = useAction(api.payments.startMembership)
  const yearly = useCheckout(() => startMembership({ term: 'yearly' }))
  const monthly = useCheckout(() => startMembership({ term: 'monthly' }))
  const busy = yearly.busy || monthly.busy
  const error = yearly.error || monthly.error
  return (
    <Panel
      words="No ads. Pay once for a full year, or pay each month. You can stop a monthly plan at any time."
      error={error}
    >
      {test ? <TestNote /> : null}
      <div className="premium-terms">
        <button
          className="main-action"
          type="button"
          disabled={busy}
          onClick={() => void yearly.pay()}
        >
          {yearly.busy
            ? 'Opening Paystack…'
            : `Go Yearly · ${showNaira(PREMIUM_YEARLY)}`}
        </button>
        <button
          className="plain"
          type="button"
          disabled={busy}
          onClick={() => void monthly.pay()}
        >
          {monthly.busy
            ? 'Opening Paystack…'
            : `Monthly · ${showNaira(PREMIUM_MONTHLY)}`}
        </button>
      </div>
      <p className="premium-note">
        Yearly: 12 months for the price of under 7. The founding price, paid
        once.
      </p>
    </Panel>
  )
}

const STATUS_WORDS: Record<Membership['status'], string> = {
  active: 'You are Premium. No ads. Paystack takes the next payment by itself.',
  failing:
    'The last payment did not go through. Paystack will try again. Check your card.',
  stopping: 'You stopped Premium. No more payments will be taken.',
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
          {busy ? 'Stopping…' : 'Stop Premium'}
        </button>
      )}
    </Panel>
  )
}

function PremiumState() {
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
      aria-label="Newfound Premium"
      ref={ref}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close()
      }}
    >
      <p className="premium-kicker">Newfound Premium</p>
      <div className="price">{showNaira(PREMIUM_MONTHLY)}</div>
      <p>
        A month, or {showNaira(PREMIUM_YEARLY)} once for a full year. Premium
        removes all ads. Free listening stays free with short ads.
      </p>
      <PremiumState />
      <div className="dialog-actions">
        <button className="plain" type="button" onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  )
}

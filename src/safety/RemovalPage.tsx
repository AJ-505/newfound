import { useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { LIMITS } from '../../convex/limits'
import { errorText } from '#/shell/errors'
import { PageFrame } from '#/shell/PageFrame'

const REASONS = [
  { reason: 'my-work', text: 'It is my work, and I did not add it' },
  { reason: 'about-me', text: 'It shows me or uses my name' },
  { reason: 'other', text: 'Something else' },
] as const

type Reason = (typeof REASONS)[number]['reason']

function RemovalForm({ onSent }: { onSent: () => void }) {
  const ask = useMutation(api.removals.ask)
  const [what, setWhat] = useState('')
  const [reason, setReason] = useState<Reason>('my-work')
  const [details, setDetails] = useState('')
  const [contact, setContact] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const send = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await ask({ what, reason, details, contact })
      onSent()
    } catch (caught) {
      setError(errorText(caught))
      setBusy(false)
    }
  }

  return (
    <form className="studio-form" onSubmit={(event) => void send(event)}>
      <label>
        What must we remove? Give a link, or the title and the creator.
        <input
          required
          maxLength={LIMITS.what}
          value={what}
          onChange={(event) => setWhat(event.target.value)}
        />
      </label>
      <label>
        Why?
        <select
          value={reason}
          onChange={(event) => setReason(event.target.value as Reason)}
        >
          {REASONS.map((choice) => (
            <option key={choice.reason} value={choice.reason}>
              {choice.text}
            </option>
          ))}
        </select>
      </label>
      <label>
        Tell us more. A link to the original work helps.
        <textarea
          required
          rows={4}
          maxLength={LIMITS.details}
          value={details}
          onChange={(event) => setDetails(event.target.value)}
        />
      </label>
      <label>
        Your email address or phone number
        <input
          required
          maxLength={LIMITS.contact}
          value={contact}
          onChange={(event) => setContact(event.target.value)}
        />
      </label>
      <p className="studio-empty">
        We use this only to answer you. We delete it when we close your request.
      </p>
      {error ? <p className="form-error">{error}</p> : null}
      <div className="actions">
        <button className="main-action" type="submit" disabled={busy}>
          {busy ? 'Sending…' : 'Send request'}
        </button>
      </div>
    </form>
  )
}

export function RemovalPage() {
  const [sent, setSent] = useState(false)
  return (
    <PageFrame>
      <section className="studio-card glass">
        {sent ? (
          <>
            <h1>We have your request</h1>
            <p className="studio-lead">
              A person will read it and answer you with the contact that you
              gave.
            </p>
          </>
        ) : (
          <>
            <h1>Ask us to remove something</h1>
            <p className="studio-lead">
              You do not need an account. If you own the page, you can remove
              your work in <a href="/studio">your studio</a>.
            </p>
            <RemovalForm onSent={() => setSent(true)} />
          </>
        )}
      </section>
    </PageFrame>
  )
}

import { useState } from 'react'
import { useAction, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import type { Creator } from '#/catalogue/catalogue'
import { TestNote } from './TestNote'
import { useCheckout } from './useCheckout'

const AMOUNTS = ['500', '1,000', '2,000', '5,000']

type Kind = 'tip' | 'personal'

function Choice({
  chosen,
  text,
  onChoose,
}: {
  chosen: boolean
  text: string
  onChoose: () => void
}) {
  return (
    <button
      className={chosen ? 'plain chosen' : 'plain'}
      type="button"
      aria-pressed={chosen}
      onClick={onChoose}
    >
      {text}
    </button>
  )
}

function Form({ creator, test }: { creator: Creator; test: boolean }) {
  const startGift = useAction(api.payments.startGift)
  const [kind, setKind] = useState<Kind>('tip')
  const [amount, setAmount] = useState('1,000')
  const [workId, setWorkId] = useState(creator.works[0]?.id ?? '')
  const [forName, setForName] = useState('')
  const [greeting, setGreeting] = useState('')
  const personal = kind === 'personal'
  const { busy, error, pay } = useCheckout(() =>
    startGift({
      creatorId: creator.id,
      kind,
      amount,
      ...(personal ? { workId, forName, greeting } : {}),
    }),
  )

  return (
    <form
      className="studio-form"
      onSubmit={(event) => {
        event.preventDefault()
        void pay()
      }}
    >
      <div className="choices">
        <Choice
          chosen={!personal}
          text={`For ${creator.name}`}
          onChoose={() => setKind('tip')}
        />
        <Choice
          chosen={personal}
          text="For somebody else"
          onChoose={() => setKind('personal')}
        />
      </div>
      <p className="studio-lead">
        {personal
          ? `Pay for a work by ${creator.name} and send it with a greeting. You get a link to share.`
          : `Say thank you to ${creator.name} with money.`}
      </p>
      {personal ? (
        <>
          <label>
            <span>Work</span>
            <select
              value={workId}
              onChange={(event) => setWorkId(event.target.value)}
            >
              {creator.works.map((work) => (
                <option key={work.id} value={work.id}>
                  {work.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Who is it for?</span>
            <input
              value={forName}
              maxLength={60}
              required
              onChange={(event) => setForName(event.target.value)}
            />
          </label>
          <label>
            <span>Greeting</span>
            <textarea
              value={greeting}
              maxLength={300}
              rows={3}
              onChange={(event) => setGreeting(event.target.value)}
            />
          </label>
        </>
      ) : null}
      <div className="choices">
        {AMOUNTS.map((value) => (
          <Choice
            key={value}
            chosen={amount === value}
            text={`₦${value}`}
            onChoose={() => setAmount(value)}
          />
        ))}
      </div>
      <label>
        <span>Amount in naira</span>
        <input
          value={amount}
          inputMode="decimal"
          required
          onChange={(event) => setAmount(event.target.value)}
        />
      </label>
      {test ? <TestNote /> : null}
      {error ? <p className="form-error">{error}</p> : null}
      <div className="actions">
        <button className="main-action" type="submit" disabled={busy}>
          {busy ? 'Opening Paystack…' : 'Pay with Paystack'}
        </button>
      </div>
    </form>
  )
}

export function GiveGift({ creator }: { creator: Creator }) {
  const mode = useQuery(api.payments.openMode)
  const [open, setOpen] = useState(false)
  if (!mode) return null
  if (!open) {
    return (
      <button
        className="main-action give"
        type="button"
        onClick={() => setOpen(true)}
      >
        Give a gift
      </button>
    )
  }
  return (
    <section className="studio-card glass give" aria-label="Give a gift">
      <Form creator={creator} test={mode === 'test'} />
      <button
        className="plain studio-cancel"
        type="button"
        onClick={() => setOpen(false)}
      >
        Cancel
      </button>
    </section>
  )
}

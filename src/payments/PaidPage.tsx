import { useEffect, useState } from 'react'
import { useAction } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { api } from '../../convex/_generated/api'
import { errorText } from '#/shell/errors'
import { PageFrame } from '#/shell/PageFrame'
import { PAID } from '#/gifts/copy'
import { TestNote } from './TestNote'

type Payment = NonNullable<FunctionReturnType<typeof api.payments.confirm>>

const TITLES: Record<Payment['status'], string> = {
  started: 'The payment is not finished',
  paid: 'Thank you',
  failed: 'The payment did not go through',
  refunded: 'This payment was returned',
}

function words(payment: Payment) {
  if (payment.status === 'started') {
    if (payment.provider === 'whop') return PAID.whopStarted
    return 'If you paid, wait a minute and check again. If you closed Paystack, nothing was taken.'
  }
  if (payment.status === 'failed') {
    return 'Nothing was taken. You can go back and try again.'
  }
  if (payment.status === 'refunded') {
    const returned = payment.refunded ?? payment.charged
    return payment.provider === 'whop'
      ? PAID.whopRefunded(returned)
      : PAID.paystackRefunded(returned)
  }
  if (payment.kind === 'membership') {
    const term =
      payment.term === 'yearly'
        ? ' You are Premium for 12 months.'
        : ' You are Premium.'
    return `You paid ${payment.charged}.${term}`
  }
  if (payment.kind === 'circle') {
    return `You joined the circle of ${payment.creatorName ?? 'a creator'}.`
  }
  return PAID.words(
    payment.amount,
    payment.creatorName ?? 'a creator',
    payment.charged,
    payment.refunded,
  )
}

function GiftLink({ code }: { code: string }) {
  const [copied, setCopied] = useState(false)
  const link = `${window.location.origin}/gift/${code}`
  const copy = async () => {
    await navigator.clipboard.writeText(link)
    setCopied(true)
  }
  return (
    <>
      <p className="studio-lead">
        Send this link with your greeting. Each person who has it can open it.
      </p>
      <p className="gift-link">{link}</p>
      <button className="plain" type="button" onClick={() => void copy()}>
        {copied ? 'Copied' : 'Copy the link'}
      </button>
    </>
  )
}

export function PaidPage({
  reference,
  paymentId,
}: {
  reference: string
  paymentId?: string
}) {
  const confirm = useAction(api.payments.confirm)
  const [payment, setPayment] = useState<Payment | null>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState(true)

  useEffect(() => {
    let live = true
    confirm({
      reference,
      ...(paymentId ? { paymentId } : {}),
    }).then(
      (next) => {
        if (!live) return
        setPayment(next)
        setBusy(false)
      },
      (caught: unknown) => {
        if (!live) return
        setError(errorText(caught))
        setBusy(false)
      },
    )
    return () => {
      live = false
    }
  }, [confirm, paymentId, reference, attempt])

  const checkAgain = () => {
    setError('')
    setBusy(true)
    setAttempt((count) => count + 1)
  }

  const again = (
    <button
      className="plain"
      type="button"
      onClick={checkAgain}
      disabled={busy}
    >
      {busy ? 'Checking…' : 'Check again'}
    </button>
  )
  return (
    <PageFrame>
      <section className="studio-card glass">
        {error ? (
          <>
            <h1>We could not check the payment</h1>
            <p className="form-error">{error}</p>
            {again}
          </>
        ) : payment === undefined ? (
          <h1>Checking your payment…</h1>
        ) : payment === null ? (
          <h1>We cannot find this payment</h1>
        ) : (
          <>
            <h1>{TITLES[payment.status]}</h1>
            <p className="studio-lead">{words(payment)}</p>
            {payment.thanksNote ? (
              <p className="studio-lead">
                {PAID.thanks(
                  payment.creatorName ?? 'the creator',
                  payment.thanksNote,
                )}
              </p>
            ) : null}
            {payment.giftCode ? <GiftLink code={payment.giftCode} /> : null}
            {payment.creatorId &&
            (payment.kind === 'tip' || payment.kind === 'personal') ? (
              <div className="paid-actions">
                {payment.status === 'paid' ? (
                  <a
                    className="main-action"
                    href={`/gift/to/${encodeURIComponent(payment.creatorId)}`}
                  >
                    {PAID.another}
                  </a>
                ) : payment.status === 'failed' ? (
                  <a
                    className="main-action"
                    href={`/gift/to/${encodeURIComponent(payment.creatorId)}`}
                  >
                    {PAID.tryAgain}
                  </a>
                ) : null}
                <a
                  className="plain"
                  href={`/creator/${encodeURIComponent(payment.creatorId)}`}
                >
                  {PAID.creatorPage(payment.creatorName ?? 'the creator')}
                </a>
              </div>
            ) : null}
            {payment.status === 'started' ? again : null}
            {payment.mode === 'test' ? (
              payment.provider === 'whop' ? (
                <p className="test-note">{PAID.whopTestNote}</p>
              ) : (
                <TestNote />
              )
            ) : null}
          </>
        )}
      </section>
    </PageFrame>
  )
}

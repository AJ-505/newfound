import { useState } from 'react'
import type { FunctionReturnType } from 'convex/server'
import { api } from '../../convex/_generated/api'
import { FORM, GIFT_HOME } from '#/gifts/copy'
import { Choice } from './Choice'
import { GiftForm } from './GiftForm'
import { WhopGiftForm } from './WhopGiftForm'
import type { GiftTarget } from './GiftForm'

export type GiftOptions = FunctionReturnType<typeof api.payments.giftOptions>

export function GiftCheckout({
  creator,
  referrer,
  options,
}: {
  creator: GiftTarget
  referrer?: string
  options: GiftOptions | undefined
}) {
  const [prefer, setPrefer] = useState<'whop' | 'paystack' | null>(null)
  if (options === undefined) return <p className="studio-lead">Loading…</p>
  const whop = options.whop
  const paystack = options.paystack
  if (!whop && !paystack) {
    return <p className="test-note">{GIFT_HOME.closedGift}</p>
  }
  const chosen = whop ? (paystack ? (prefer ?? 'whop') : 'whop') : 'paystack'
  return (
    <>
      {whop && paystack ? (
        <div className="provider-choice">
          <p className="provider-choice-label">{FORM.providerLabel}</p>
          <div className="choices">
            <Choice
              chosen={chosen === 'whop'}
              text={
                whop.mode === 'test' ? FORM.whopTestChoice : FORM.whopChoice
              }
              onChoose={() => setPrefer('whop')}
            />
            <Choice
              chosen={chosen === 'paystack'}
              text={FORM.paystackChoice(paystack === 'test')}
              onChoose={() => setPrefer('paystack')}
            />
          </div>
        </div>
      ) : null}
      {chosen === 'whop' && whop ? (
        <WhopGiftForm
          creator={creator}
          test={whop.mode === 'test'}
          referrer={referrer}
        />
      ) : (
        <GiftForm
          creator={creator}
          test={paystack === 'test'}
          referrer={referrer}
        />
      )}
    </>
  )
}

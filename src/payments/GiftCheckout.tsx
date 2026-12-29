import type { FunctionReturnType } from 'convex/server'
import { api } from '../../convex/_generated/api'
import { GIFT_HOME } from '#/gifts/copy'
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
  if (options === undefined) return <p className="studio-lead">Loading…</p>
  const whop = options.whop
  const paystack = options.paystack
  if (!whop && !paystack) {
    return <p className="test-note">{GIFT_HOME.closedGift}</p>
  }
  if (whop) {
    return (
      <WhopGiftForm
        creator={creator}
        test={whop.mode === 'test'}
        referrer={referrer}
      />
    )
  }
  return (
    <GiftForm
      creator={creator}
      test={paystack === 'test'}
      referrer={referrer}
    />
  )
}

import { useState } from 'react'
import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { FORM } from '#/gifts/copy'
import { GiftCheckout } from './GiftCheckout'
import type { GiftTarget } from './GiftForm'

export function GiveGift({
  creator,
  openGift = false,
}: {
  creator: GiftTarget
  openGift?: boolean
}) {
  const options = useQuery(api.payments.giftOptions)
  const [open, setOpen] = useState(openGift === true)
  if (!options) return null
  if (options.paystack === null && options.whop === null) return null
  if (!open) {
    return (
      <button
        className="main-action give"
        type="button"
        aria-label={FORM.button}
        onClick={() => setOpen(true)}
      >
        {FORM.button}
      </button>
    )
  }
  return (
    <section className="studio-card glass give" aria-label={FORM.button}>
      <GiftCheckout creator={creator} options={options} />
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

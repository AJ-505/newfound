import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { GIFT_SHARE, STUDIO } from '#/gifts/copy'
import { giftStatus } from '#/gifts/status'

const day = (at: number) =>
  new Date(at).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

export function Earnings() {
  const earnings = useQuery(api.payments.earnings)
  const options = useQuery(api.payments.giftOptions)
  if (!earnings) return null
  const status = giftStatus(options)
  return (
    <section className="studio-card glass">
      <p className="studio-kicker">Gifts from people</p>
      <h2>{earnings.creatorShare}</h2>
      <p className="studio-lead">
        {STUDIO.keepLead(GIFT_SHARE.creator, GIFT_SHARE.newfound)}
      </p>
      <dl className="earnings-summary">
        <div>
          <dt>{STUDIO.summaryGross}</dt>
          <dd>{earnings.gross}</dd>
        </div>
        <div>
          <dt>{STUDIO.summaryCommission(GIFT_SHARE.newfound)}</dt>
          <dd>{earnings.commission}</dd>
        </div>
        <div>
          <dt>{STUDIO.summaryFee}</dt>
          <dd>{earnings.fee}</dd>
        </div>
      </dl>
      <p className="studio-lead">{STUDIO.ledgerHelper}</p>
      <p className="studio-lead">
        {earnings.test ? STUDIO.testNote : STUDIO.payoutNote}
      </p>
      {options ? <p className="form-note">{status.line}</p> : null}
      {earnings.gifts.length === 0 ? (
        <p className="studio-empty">No gifts yet.</p>
      ) : (
        <ul className="earnings">
          {earnings.gifts.map((gift) => (
            <li key={gift.id}>
              <span>
                {gift.name ?? 'A supporter'} ·{' '}
                {gift.kind === 'personal' ? 'Personal gift' : 'Gift'} ·{' '}
                {day(gift.at)}
                {gift.referrer ? STUDIO.via(gift.referrer) : ''}
              </span>
              <span>
                {gift.amount}
                {gift.returned ? `, ${gift.returned} returned` : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

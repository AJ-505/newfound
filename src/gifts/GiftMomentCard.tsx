import { CARD, cardBody, cardKicker } from './copy'
import type { GiftCard } from './rules'

export function GiftMomentCard({
  card,
  premium = false,
  onSend,
  onNotNow,
  onQuiet,
  onMute,
  onOptOut,
}: {
  card: GiftCard
  premium?: boolean
  onSend: () => void
  onNotNow: () => void
  onQuiet: () => void
  onMute: () => void
  onOptOut: () => void
}) {
  return (
    <aside
      className={
        premium ? 'gift-moment gift-moment-quiet glass' : 'gift-moment glass'
      }
      role="status"
      aria-live="polite"
    >
      <p className="gift-moment-kicker">{cardKicker(card.moment, card.step)}</p>
      <p className="gift-moment-body">
        {cardBody(
          card.moment,
          card.step,
          card.creatorName,
          card.workTitle,
          premium,
        )}
      </p>
      <div className="gift-moment-actions">
        <button className="main-action" type="button" onClick={onSend}>
          {CARD.primary}
        </button>
        <button
          className="plain gift-moment-not"
          type="button"
          onClick={onNotNow}
        >
          {CARD.secondary}
        </button>
      </div>
      <details className="gift-moment-more">
        <summary>{CARD.menu}</summary>
        <div className="gift-moment-menu">
          <button type="button" onClick={onQuiet}>
            {CARD.menuQuiet}
          </button>
          <button type="button" onClick={onMute}>
            {CARD.menuMute}
          </button>
          <button type="button" onClick={onOptOut}>
            {CARD.menuOptOut}
          </button>
        </div>
      </details>
      <p className="gift-moment-footer">
        {CARD.footer} <a href="/rules#gifts">{CARD.footerLink}</a>
      </p>
    </aside>
  )
}

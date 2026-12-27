import { PREMIUM_MONTHLY, showNaira } from '../../convex/money'
import { GIFT_PITCH } from '#/gifts/copy'

export function HomeHero({
  onListen,
  onPremium,
  compact,
}: {
  onListen: () => void
  onPremium: () => void
  compact: boolean
}) {
  return (
    <section className="hero glass" aria-labelledby="hero-title">
      <p className="hero-kicker">New African music and art, found first</p>
      <h1 id="hero-title">The home of new African music and art.</h1>
      <p className="hero-lead">
        Hear the next sound and see the next name before everyone else. Listen
        free with short ads, or go Premium for {showNaira(PREMIUM_MONTHLY)} a
        month and hear no ads. Send a cash gift or gift a work to a creator you
        love.
      </p>
      <div className="hero-actions">
        <a className="main-action hero-gift" href="/gift">
          {GIFT_PITCH.ctaFan}
        </a>
        <button className="plain hero-listen" type="button" onClick={onListen}>
          Listen free
        </button>
        <button
          className="plain hero-premium"
          type="button"
          onClick={onPremium}
        >
          Go Premium
        </button>
        <a className="hero-upload" href="/studio">
          {compact ? 'Upload your art' : 'Are you a creator? Upload your art'}
        </a>
      </div>
      <p className="hero-proof">
        Every new creator meets 100 real listeners first. Nobody can pay to move
        up.
      </p>
    </section>
  )
}

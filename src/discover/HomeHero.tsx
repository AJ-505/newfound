import { PREMIUM_MONTHLY, showNaira } from '../../convex/money'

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
        month and hear no ads.
      </p>
      <div className="hero-actions">
        <button className="main-action" type="button" onClick={onListen}>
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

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
      <p className="hero-kicker">Music, art, film and fashion from Africa</p>
      <h1 id="hero-title">The home of new African music and art.</h1>
      <p className="hero-lead">
        Find the next sound and the next name before everyone else. Listen
        free with a few short ads, or go Premium for ₦1,000 a month and hear
        no ads.
      </p>
      <div className="hero-actions">
        <button className="main-action" type="button" onClick={onListen}>
          Listen free
        </button>
        <button className="plain hero-premium" type="button" onClick={onPremium}>
          Go Premium
        </button>
        <a className="hero-upload" href="/studio">
          {compact ? 'Upload your art' : 'Are you a creator? Upload your art'}
        </a>
      </div>
    </section>
  )
}

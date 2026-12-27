import type { ReactNode } from 'react'

export function PageFrame({
  children,
  controls,
}: {
  children: ReactNode
  controls?: ReactNode
}) {
  return (
    <>
      <header className="top glass">
        <span className="brand">
          <span className="mark" aria-hidden="true" />
          <span className="word">Newfound</span>
        </span>
        <div className="side-group">
          <p className="side-head">Browse</p>
          <a className="member push" href="/">
            Discover
          </a>
        </div>
        {controls ? (
          <div className="side-group side-foot">{controls}</div>
        ) : null}
      </header>
      <main className="studio">{children}</main>
    </>
  )
}

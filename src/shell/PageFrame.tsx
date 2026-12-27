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
        <a className="member push" href="/">
          Discover
        </a>
        {controls}
      </header>
      <main className="studio">{children}</main>
    </>
  )
}

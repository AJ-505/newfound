import type { ReactNode } from 'react'

export function PublicHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="listed-top glass">
      <a className="landing-brand" href="/">
        <span className="mark" aria-hidden="true" />
        <span className="word">Newfound</span>
      </a>
      {children}
    </header>
  )
}

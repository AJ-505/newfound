import type { LinkKind, ProfileLink } from '../../convex/links'

export function linkLabel(kind: LinkKind): string {
  const labels: Record<LinkKind, string> = {
    instagram: 'Instagram',
    x: 'X',
    audiomack: 'Audiomack',
    spotify: 'Spotify',
    behance: 'Behance',
    site: 'Website',
  }
  return labels[kind]
}

export function CreatorLinks({ links }: { links: readonly ProfileLink[] }) {
  if (links.length === 0) return null
  return (
    <div className="creator-links">
      {links.map((link) => (
        <a
          className="creator-link"
          key={link.url}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {linkLabel(link.kind)}
        </a>
      ))}
    </div>
  )
}

import { useState } from 'react'
import { SHARE } from '#/gifts/copy'
import { giftUrl, whatsappShareUrl } from './links'

function CopyButton({ link }: { link: string }) {
  const [label, setLabel] = useState(SHARE.copy)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setLabel(SHARE.copied)
    } catch {
      setLabel(SHARE.copyFailed)
    }
  }
  return (
    <button
      className="plain gift-share-copy"
      type="button"
      onClick={() => void copy()}
    >
      {label}
    </button>
  )
}

export function GiftLinkShare({
  creatorId,
  creatorName,
  variant,
}: {
  creatorId: string
  creatorName: string
  variant: 'studio' | 'page'
}) {
  const link = giftUrl(creatorId)
  const message =
    variant === 'studio'
      ? SHARE.creatorMessage(link)
      : SHARE.fanMessage(creatorName, link)
  const body = (
    <>
      <p className="gift-share-title">
        {variant === 'studio' ? SHARE.studioKicker : SHARE.pageKicker}
      </p>
      {variant === 'studio' ? (
        <>
          <h2>{SHARE.studioTitle}</h2>
          <p className="studio-lead">{SHARE.studioLead}</p>
        </>
      ) : (
        <p className="studio-lead">{SHARE.pageLead(creatorName)}</p>
      )}
      <p className="gift-link">{link}</p>
      <div className="gift-share-actions">
        <CopyButton link={link} />
        <a
          className="plain gift-share-whatsapp"
          href={whatsappShareUrl(message)}
          target="_blank"
          rel="noopener noreferrer"
        >
          {SHARE.whatsapp}
        </a>
      </div>
    </>
  )
  if (variant === 'studio') {
    return (
      <section
        className="studio-card glass gift-share"
        aria-label={SHARE.studioKicker}
      >
        {body}
      </section>
    )
  }
  return <div className="gift-share gift-share-page">{body}</div>
}

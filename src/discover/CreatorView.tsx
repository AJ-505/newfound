import { isSong } from '#/catalogue/catalogue'
import type { Creator, Song } from '#/catalogue/catalogue'
import { CirclePanel } from '#/circle/CirclePanel'
import { CreatorLinks } from './CreatorLinks'
import { FORM } from '#/gifts/copy'
import { GiftWall } from '#/gifts/GiftWall'
import { GiveGift } from '#/payments/GiveGift'
import { Report } from '#/safety/Report'
import { GiftLinkShare } from '#/share/GiftLinkShare'
import { kindLine } from './present'
import { PieceRows, SongCard } from './WorkCards'
import type { CardActions } from './WorkCards'

export function CreatorView({
  creator,
  song,
  small,
  actions,
  openGift,
}: {
  creator: Creator | undefined
  song: Song | null
  small: boolean
  actions: CardActions
  openGift?: boolean
}) {
  if (!creator) {
    return (
      <div className="none">
        <h2>This creator page is empty</h2>
        <p>The creator has no work here now. Look at Discover instead.</p>
      </div>
    )
  }
  const songs = creator.works.filter(isSong)
  const pieces = creator.works.filter((work) => !isSong(work))
  return (
    <>
      <div className="head">
        <h1 tabIndex={-1}>{creator.name}</h1>
        <p className="tuned">{kindLine(creator)}</p>
      </div>
      <p className="creator-about">{creator.about}</p>
      <CreatorLinks links={creator.links ?? []} />
      {creator.sample ? null : (
        <section
          className="gift-cta glass"
          aria-label={FORM.ctaHeading(creator.name)}
        >
          <p className="studio-kicker">{FORM.ctaKicker}</p>
          <h2>{FORM.ctaHeading(creator.name)}</h2>
          <p className="studio-lead">{FORM.ctaLead}</p>
          <GiveGift
            key={`${creator.id}-${openGift ? 'open' : 'closed'}`}
            creator={creator}
            openGift={openGift}
          />
          <GiftLinkShare
            creatorId={creator.id}
            creatorName={creator.name}
            variant="page"
          />
        </section>
      )}
      {creator.sample ? null : (
        <GiftWall key={`wall-${creator.id}`} creator={creator} />
      )}
      {creator.sample ? null : (
        <CirclePanel key={`circle-${creator.id}`} creator={creator} />
      )}
      {songs.length > 0 ? (
        <div className="wall">
          {songs.map((work) => (
            <SongCard
              key={work.id}
              work={work}
              playing={song?.id === work.id}
              actions={actions}
            />
          ))}
        </div>
      ) : null}
      {pieces.length > 0 ? (
        <div className="hang">
          <PieceRows
            pieces={pieces}
            targets={small ? [1.3] : [2.4, 3]}
            actions={actions}
          />
        </div>
      ) : null}
      {creator.sample ? null : (
        <Report key={creator.id} target={{ creatorId: creator.id }} />
      )}
    </>
  )
}

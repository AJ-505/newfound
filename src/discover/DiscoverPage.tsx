import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { useClerk } from '@clerk/tanstack-react-start'
import { useLocation, useNavigate } from '@tanstack/react-router'
import { isSong } from '#/catalogue/catalogue'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from '#/components/ui/sidebar'
import { PREMIUM_MONTHLY, showNaira } from '../../convex/money'
import type { PlacedWork } from '#/catalogue/catalogue'
import { usePlayer } from '#/player/context'
import { closeTo, recommend } from '#/taste/recommend'
import { CreatorView } from './CreatorView'
import { HomeHero } from './HomeHero'
import * as P from './present'
import { TABS, pickReason } from './present'
import type { Tab } from './present'
import { TasteDialog } from './TasteDialog'
import { useDiscover } from './useDiscover'
import type { Discover } from './useDiscover'
import { useMediaQuery } from './useMediaQuery'
import { useShownCards } from './useShownCards'
import {
  BecauseBlock,
  Icon,
  PersonRow,
  Piece,
  PieceRows,
  Section,
  Slice,
  SongCard,
  TrackRow,
} from './WorkCards'
import type { CardActions } from './WorkCards'
import { WorkDialog } from './WorkDialog'

const FIELD_PEOPLE: Record<string, string> = {
  Music: 'musicians',
  Drawings: 'people who draw',
  Paintings: 'painters',
  Photography: 'photographers',
  Film: 'film makers',
  Fashion: 'designers',
}

const hashOf = (tab: Tab) =>
  tab === 'For you' ? '' : tab.toLowerCase().replace(' ', '-')

const tabOf = (hash: string): Tab =>
  TABS.find((tab) => hashOf(tab) === hash.replace(/^#/, '')) ?? 'For you'

export function DiscoverPage({ creatorId }: { creatorId?: string }) {
  const discover = useDiscover()
  if (!discover) return <div className="loading-screen">Loading…</div>
  return <DiscoverScreen discover={discover} creatorId={creatorId} />
}

function DiscoverScreen({
  discover,
  creatorId,
}: {
  discover: Discover
  creatorId?: string
}) {
  const { catalogue, taste, moment, interests, liked } = discover
  const { respond, saveInterests, toggleLike } = discover
  const { signOut } = useClerk()
  const navigate = useNavigate()
  const tab = tabOf(useLocation({ select: (location) => location.hash }))
  const player = usePlayer()
  const { setSongs } = player

  const [query, setQuery] = useState('')
  const [style, setStyle] = useState('all')
  const [detailId, setDetailId] = useState<string | null>(null)
  const [tasteOpen, setTasteOpen] = useState(false)
  const mainRef = useRef<HTMLElement | null>(null)
  const small = useMediaQuery('(max-width: 980px)')
  const compact = useMediaQuery('(max-width: 1520px)')

  const ranked = useMemo(
    () => recommend(catalogue, taste, moment),
    [catalogue, taste, moment],
  )
  const picks = useMemo(() => P.pickMap(ranked), [ranked])

  useEffect(() => {
    setSongs(catalogue.songs)
  }, [catalogue.songs, setSongs])

  useShownCards(
    mainRef,
    creatorId ? null : `${tab}|${query.trim()}|${style}`,
    catalogue,
  )

  const openWork = (work: PlacedWork) => {
    setDetailId(work.id)
    respond(work, 'open')
  }

  const playWork = (work: PlacedWork) => {
    if (isSong(work)) player.toggle(work)
    else openWork(work)
  }

  const goTab = (next: Tab) => {
    setQuery('')
    void navigate({
      to: '/',
      search: {},
      hash: hashOf(next),
      hashScrollIntoView: false,
      replace: true,
    })
    window.scrollTo(0, 0)
  }

  const openCreator = (id: string) => {
    setDetailId(null)
    setQuery('')
    void navigate({ to: '/', search: { creator: id } })
  }

  const actions: CardActions = {
    liked,
    onLike: toggleLike,
    onOpen: openWork,
    onPlay: playWork,
  }

  const searchResults = query.trim() ? P.searchCreators(catalogue, query) : []
  const detailWork = detailId
    ? (catalogue.workById.get(detailId) ?? null)
    : null

  let content: ReactNode
  if (creatorId) {
    content = (
      <CreatorView
        creator={catalogue.creatorById.get(creatorId)}
        song={player.playing ? player.song : null}
        small={small}
        actions={actions}
      />
    )
  } else if (query.trim()) {
    const found = searchResults
    if (found.length === 0) {
      content = (
        <>
          <div className="head">
            <h1>Search</h1>
          </div>
          <div className="none">
            <h2>Nothing for "{query.trim()}"</h2>
            <p>Try a name, a city such as Jos, or a style such as highlife.</p>
          </div>
        </>
      )
    } else {
      const heard = found.flatMap((creator) => creator.works).filter(isSong)
      const seen = found
        .flatMap((creator) => creator.works)
        .filter((work) => !work.audio)
      content = (
        <>
          <div className="head">
            <h1>
              {found.length} {found.length === 1 ? 'creator' : 'creators'}
            </h1>
          </div>
          <ul className="people">
            {found.slice(0, 12).map((creator) => (
              <PersonRow key={creator.id} creator={creator} actions={actions} />
            ))}
          </ul>
          {heard.length > 0 ? (
            <Section heading="Songs">
              <div className="rail">
                {heard.map((work) => (
                  <SongCard
                    key={work.id}
                    work={work}
                    playing={player.playing && player.song?.id === work.id}
                    actions={actions}
                  />
                ))}
              </div>
            </Section>
          ) : null}
          {seen.length > 0 ? (
            <Section heading="Work">
              <PieceRows
                pieces={seen}
                targets={small ? [1.3] : [3.6]}
                actions={actions}
              />
            </Section>
          ) : null}
        </>
      )
    }
  } else if (tab === 'For you') {
    const view = P.forYouView(catalogue, taste, moment)
    const shown = new Set(view.lead.map(({ creator }) => creator.id))
    const blocks = view.sources
      .map((sourceId) =>
        P.becauseSectionView(catalogue, taste, moment, sourceId, shown),
      )
      .filter((block): block is NonNullable<typeof block> => block !== null)
    const quiet = view.ranked
      .filter(({ creator }) => creator.shown < 100)
      .slice(0, small ? 6 : 12)
      .map(({ creator }) => creator)
    const films = view.ranked
      .filter(({ creator }) => creator.medium === 'film')
      .map(({ creator }) => creator.works[0])
    const tasteWords = view.tastes
    content = (
      <>
        <HomeHero
          compact={compact}
          onListen={() => {
            player.playOrPause()
            const target = document.querySelector('.head')
            target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }}
          onPremium={player.openPremium}
        />
        <div className="head">
          <h1 tabIndex={-1}>For you</h1>
          <p className="tuned" aria-live="polite">
            Tuned to{' '}
            {tasteWords.length > 0
              ? P.tasteText(tasteWords)
              : 'what you play and like'}
          </p>
        </div>
        <div className="lead">
          {view.lead.map((entry, index) => (
            <Slice
              key={entry.creator.id}
              entry={entry}
              playing={
                player.playing && player.song?.id === entry.creator.works[0].id
              }
              actions={actions}
              priority={index < 2}
            />
          ))}
        </div>
        {blocks.slice(0, 2).map((block) => (
          <BecauseBlock
            key={block.source.id}
            view={block}
            actions={actions}
            small={small}
          />
        ))}
        <Section heading="Seen by fewer than 100 people">
          <ul className="people">
            {quiet.map((creator) => (
              <PersonRow key={creator.id} creator={creator} actions={actions} />
            ))}
          </ul>
        </Section>
        {blocks.slice(2).map((block) => (
          <BecauseBlock
            key={block.source.id}
            view={block}
            actions={actions}
            small={small}
          />
        ))}
        <Section heading="Short films">
          <div className="films">
            {films.map((work) => (
              <Piece key={work.id} work={work} actions={actions} />
            ))}
          </div>
        </Section>
      </>
    )
  } else if (tab === 'Music') {
    const view = P.musicView(catalogue, taste, moment, style)
    const covers = view.covers.filter(isSong)
    content = (
      <>
        <div className="head">
          <h1 tabIndex={-1}>Music</h1>
          <div className="styles">
            {['all', ...view.genres].map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={style === name}
                onClick={() => setStyle(name)}
              >
                {name.charAt(0).toUpperCase() + name.slice(1)}
              </button>
            ))}
          </div>
        </div>
        <div className={`wall ${covers.length === 18 ? 'full' : ''}`}>
          {covers.map((work) => (
            <SongCard
              key={work.id}
              work={work}
              playing={player.playing && player.song?.id === work.id}
              actions={actions}
            />
          ))}
        </div>
        <Section heading="Every song">
          <ul className="table">
            {view.all.map((work) => (
              <TrackRow
                key={work.id}
                work={work}
                playing={player.playing && player.song?.id === work.id}
                actions={actions}
              />
            ))}
          </ul>
        </Section>
      </>
    )
  } else {
    const medium = P.TAB_MEDIUM[tab]
    const items = P.artView(catalogue, taste, moment, medium)
    const shapes: Record<string, number[]> = {
      Paintings: [1.9, 2.9, 2.1],
      Drawings: [2.5, 3.2],
      Photography: [2.8, 2.2, 3],
      Film: [2.6],
      Fashion: [2.4, 3],
    }
    const targets = small ? [0.7, 1.3, 1.3] : (shapes[tab] ?? [2.4, 3])
    content = (
      <>
        <div className="head">
          <h1 tabIndex={-1}>{tab}</h1>
          <p className="tuned">
            {items.length} {FIELD_PEOPLE[tab]}, led by your taste
          </p>
        </div>
        <div
          className={`hang ${tab === 'Photography' || tab === 'Film' ? 'tight' : ''}`}
        >
          <PieceRows pieces={items} targets={targets} actions={actions} />
        </div>
      </>
    )
  }

  return (
    <SidebarProvider style={{ '--sidebar-width': '220px' } as CSSProperties}>
      <Sidebar collapsible="offcanvas">
        <SidebarHeader>
          <a className="brand" href="/">
            <span className="mark" aria-hidden="true" />
            <span className="word">Newfound</span>
          </a>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Browse</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {TABS.map((item) => (
                  <SidebarMenuItem key={item}>
                    <SidebarMenuButton
                      isActive={tab === item && !query && !creatorId}
                      onClick={() => goTab(item)}
                    >
                      <span>{item}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          <SidebarGroup>
            <SidebarGroupLabel>Find</SidebarGroupLabel>
            <SidebarGroupContent>
              <label className="search">
                <Icon name="magnifying-glass" />
                <span className="hidden-text">Search</span>
                <input
                  type="search"
                  placeholder="Name, city or style"
                  autoComplete="off"
                  spellCheck={false}
                  value={query}
                  onChange={(event) => {
                    if (creatorId) goTab('For you')
                    setQuery(event.target.value)
                    window.scrollTo(0, 0)
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== 'Escape' || !query) return
                    event.preventDefault()
                    setQuery('')
                    window.scrollTo(0, 0)
                  }}
                />
              </label>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton onClick={() => setTasteOpen(true)}>
                <span>Your taste</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton asChild>
                <a href="/studio">Upload your art</a>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton onClick={player.openPremium}>
                <span>
                  {player.premium === true ? 'Premium' : 'Membership'}
                </span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
          <div className="sidebar-cta">
            <p>New African music and art, found first.</p>
            <button
              className="main-action"
              type="button"
              onClick={player.openPremium}
            >
              {player.premium === true ? 'Premium is on' : 'Go Premium'}
            </button>
          </div>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="mobile-bar">
          <span className="brand">
            <span className="mark" aria-hidden="true" />
            <span className="word">Newfound</span>
          </span>
          <SidebarTrigger />
        </header>

        <main ref={mainRef}>
          {content}
          <footer>
            Sample creators are invented examples and are marked sample. Real
            creators confirm that their work is theirs. Listening and looking
            are free with short ads. Premium removes ads for{' '}
            {showNaira(PREMIUM_MONTHLY)} a month.{' '}
            <a href="/rules">Rules and privacy</a>{' '}
            <a href="/removal">Ask for a removal</a>
          </footer>
        </main>
      </SidebarInset>

      <WorkDialog
        work={detailWork}
        reason={
          detailWork
            ? pickReason(picks.get(detailWork.creator.id), taste, catalogue)
            : ''
        }
        near={
          detailWork ? closeTo(catalogue, detailWork.creator, moment, 3) : []
        }
        playing={player.playing && player.song?.id === detailWork?.id}
        actions={actions}
        onClose={() => setDetailId(null)}
        onCreator={openCreator}
        onWatch={respond}
      />

      {tasteOpen ? (
        <TasteDialog
          interests={interests}
          onClose={() => setTasteOpen(false)}
          onSave={(next) => {
            saveInterests(next)
          }}
          onSignOut={() => {
            setTasteOpen(false)
            signOut({ redirectUrl: '/' })
          }}
        />
      ) : null}
    </SidebarProvider>
  )
}

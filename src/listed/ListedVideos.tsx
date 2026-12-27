import { useEffect, useRef, useState } from 'react'
import { useAction } from 'convex/react'
import { api } from '../../convex/_generated/api'

interface YoutubeVideo {
  id: string
  title: string
}

interface YoutubePlayer {
  destroy?: () => void
}

interface YoutubeApi {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string
      width: string
      height: string
      playerVars: Record<string, string | number>
      events: { onError: (event: { data: number }) => void }
    },
  ) => YoutubePlayer
}

declare global {
  interface Window {
    YT?: YoutubeApi
    onYouTubeIframeAPIReady?: () => void
  }
}

let apiPromise: Promise<void> | null = null

function loadYouTubeApi() {
  if (typeof window === 'undefined') return Promise.resolve()
  if (window.YT?.Player) return Promise.resolve()
  if (!apiPromise) {
    apiPromise = new Promise<void>((resolve) => {
      const previous = window.onYouTubeIframeAPIReady
      window.onYouTubeIframeAPIReady = () => {
        previous?.()
        resolve()
      }
      const script = document.createElement('script')
      script.src = 'https://www.youtube.com/iframe_api'
      script.async = true
      document.head.appendChild(script)
    })
  }
  return apiPromise
}

function VideoEmbed({ video }: { video: YoutubeVideo }) {
  const holderRef = useRef<HTMLDivElement | null>(null)
  const [blocked, setBlocked] = useState(false)

  useEffect(() => {
    let cancelled = false
    let player: YoutubePlayer | null = null
    const holder = holderRef.current
    loadYouTubeApi()
      .then(() => {
        if (cancelled || !holder || !window.YT) return
        const target = document.createElement('div')
        holder.appendChild(target)
        player = new window.YT.Player(target, {
          videoId: video.id,
          width: '100%',
          height: '100%',
          playerVars: { rel: 0 },
          events: {
            onError: (event) => {
              if (event.data === 101 || event.data === 150) {
                setBlocked(true)
              }
            },
          },
        })
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
      try {
        player?.destroy?.()
      } catch {
        return
      }
      if (holder) holder.replaceChildren()
    }
  }, [video.id])

  if (blocked) {
    return (
      <div className="listed-video-blocked glass">
        <p>{video.title}</p>
        <a
          className="plain"
          href={`https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Watch on YouTube
        </a>
      </div>
    )
  }

  return (
    <figure className="listed-video">
      <div className="listed-video-frame" ref={holderRef} />
      <figcaption>{video.title}</figcaption>
    </figure>
  )
}

export function ListedVideos({
  listedId,
  initialVideos,
  fetchedAt,
}: {
  listedId: string
  initialVideos: YoutubeVideo[]
  fetchedAt: number | null
}) {
  const load = useAction(api.listed.videos)
  const [videos, setVideos] = useState<YoutubeVideo[]>(initialVideos)
  const [checked, setChecked] = useState(initialVideos.length > 0)

  useEffect(() => {
    const fresh = fetchedAt !== null && Date.now() - fetchedAt < 86_400_000
    if (fresh && initialVideos.length > 0) return
    let alive = true
    load({ listedId }).then(
      (found) => {
        if (!alive) return
        setVideos(found)
        setChecked(true)
      },
      () => {
        if (alive) setChecked(true)
      },
    )
    return () => {
      alive = false
    }
  }, [fetchedAt, initialVideos.length, listedId, load])

  if (videos.length === 0) return checked ? null : null
  const shown = videos.slice(0, 4)
  return (
    <section className="listed-videos" aria-labelledby="listed-videos-title">
      <h2 id="listed-videos-title">Official video from YouTube</h2>
      <p className="listed-videos-lead">
        Plays from YouTube. Views and ads stay on YouTube.
      </p>
      <div className="listed-videos-grid">
        {shown.map((video) => (
          <VideoEmbed key={video.id} video={video} />
        ))}
      </div>
    </section>
  )
}

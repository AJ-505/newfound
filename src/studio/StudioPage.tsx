import { useState } from 'react'
import type { FormEvent } from 'react'
import { useClerk } from '@clerk/tanstack-react-start'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import {
  MAX_AUDIO_BYTES,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  WORK_KINDS,
} from '../../convex/limits'
import type { WorkKind } from '../../convex/limits'
import { GENRES, MEDIA, MOODS } from '#/catalogue/vocabulary'
import type { Medium } from '#/catalogue/vocabulary'

const MB = 1024 * 1024

const label = (text: string) =>
  text
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')

function errorText(error: unknown) {
  if (error instanceof Error) return error.message
  return 'Something went wrong. Try again.'
}

function readImageSize(file: File) {
  return new Promise<{ width: number; height: number }>((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve({ width: image.naturalWidth, height: image.naturalHeight })
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('The picture could not be read'))
    }
    image.src = url
  })
}

function readAudioSeconds(file: File) {
  return new Promise<number>((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const audio = new Audio()
    audio.preload = 'metadata'
    audio.onloadedmetadata = () => {
      URL.revokeObjectURL(url)
      if (!Number.isFinite(audio.duration) || audio.duration < 1) {
        reject(new Error('The song length could not be read'))
        return
      }
      resolve(Math.round(audio.duration))
    }
    audio.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('The song could not be read'))
    }
    audio.src = url
  })
}

function checkFile(file: File, maxBytes: number, prefix: string, name: string) {
  if (file.size === 0) throw new Error(`The ${name} file is empty`)
  if (file.size > maxBytes) {
    throw new Error(
      `The ${name} is over the ${Math.round(maxBytes / MB)} MB limit`,
    )
  }
  if (!file.type.startsWith(prefix)) {
    throw new Error(`The ${name} file has the wrong type`)
  }
}

function CreateProfile({ inviteCode }: { inviteCode: string }) {
  const createCreator = useMutation(api.studio.createCreator)
  const [name, setName] = useState('')
  const [place, setPlace] = useState('')
  const [medium, setMedium] = useState<Medium>('music')
  const [genre, setGenre] = useState(GENRES.music[0] ?? '')
  const [mood, setMood] = useState<string>(MOODS[0])
  const [language, setLanguage] = useState('')
  const [about, setAbout] = useState('')
  const [declare, setDeclare] = useState(false)
  const [code, setCode] = useState(inviteCode)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await createCreator({
        name,
        place,
        medium,
        genre,
        mood,
        language: language.trim() || undefined,
        about,
        declare,
        inviteCode: code.trim() || undefined,
      })
    } catch (caught) {
      setError(errorText(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="studio-card glass">
      <h1>Make your creator page</h1>
      <p className="studio-lead">
        Show your pictures, songs or films on Newfound. You confirm that the
        profile and every work you upload are yours.
      </p>
      <form className="studio-form" onSubmit={submit}>
        <label>
          <span>Name</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={80}
            required
          />
        </label>
        <label>
          <span>Place</span>
          <input
            value={place}
            onChange={(event) => setPlace(event.target.value)}
            maxLength={60}
            placeholder="Lagos"
            required
          />
        </label>
        <div className="form-row">
          <label>
            <span>Kind of work</span>
            <select
              value={medium}
              onChange={(event) => {
                const next = event.target.value as Medium
                setMedium(next)
                setGenre(GENRES[next][0] ?? '')
              }}
            >
              {MEDIA.map((value) => (
                <option key={value} value={value}>
                  {label(value)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Style</span>
            <select
              value={genre}
              onChange={(event) => setGenre(event.target.value)}
            >
              {GENRES[medium].map((value) => (
                <option key={value} value={value}>
                  {label(value)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Mood</span>
            <select
              value={mood}
              onChange={(event) => setMood(event.target.value)}
            >
              {MOODS.map((value) => (
                <option key={value} value={value}>
                  {label(value)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          <span>Language (optional)</span>
          <input
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
            maxLength={40}
          />
        </label>
        <label>
          <span>A short description</span>
          <textarea
            value={about}
            onChange={(event) => setAbout(event.target.value)}
            maxLength={600}
            rows={4}
            required
          />
        </label>
        <label>
          <span>Invite code (optional)</span>
          <input
            value={code}
            onChange={(event) => setCode(event.target.value)}
            maxLength={20}
            placeholder="From a creator who invited you"
          />
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={declare}
            onChange={(event) => setDeclare(event.target.checked)}
          />
          <span>
            This is my own profile. I am 18 or older. I will only upload work
            that I made and own.
          </span>
        </label>
        {error ? <p className="form-error">{error}</p> : null}
        <button className="main-action" type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Create my page'}
        </button>
      </form>
    </section>
  )
}

function kindsFor(medium: string): WorkKind[] {
  if (medium === 'music') return ['song']
  if (medium === 'film') return ['film']
  return ['picture']
}

function StudioHome({
  studio,
}: {
  studio: StudioData & { creator: StudioCreator }
}) {
  const generateUploadUrl = useMutation(api.studio.generateUploadUrl)
  const addWork = useMutation(api.studio.addWork)
  const createInvite = useMutation(api.studio.createInvite)
  const kinds = kindsFor(studio.creator.medium)
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState<WorkKind>(kinds[0] ?? 'picture')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [audioFile, setAudioFile] = useState<File | null>(null)
  const [videoFile, setVideoFile] = useState<File | null>(null)
  const [declare, setDeclare] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [formKey, setFormKey] = useState(0)
  const [inviteLink, setInviteLink] = useState('')
  const [inviteError, setInviteError] = useState('')

  const upload = async (file: File, fallbackType: string) => {
    const url = (await generateUploadUrl()) as string
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': file.type || fallbackType },
      body: file,
    })
    if (!response.ok) throw new Error('The file could not be uploaded')
    const result = (await response.json()) as { storageId?: string }
    if (!result.storageId) throw new Error('The file could not be uploaded')
    return result.storageId
  }

  const submitWork = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (!title.trim()) throw new Error('Add a title')
      if (!declare) throw new Error('Confirm that this work is yours')
      let width: number | undefined
      let height: number | undefined
      let seconds: number | undefined
      if (imageFile) {
        checkFile(imageFile, MAX_IMAGE_BYTES, 'image/', 'picture')
        const size = await readImageSize(imageFile)
        width = size.width
        height = size.height
      }
      if (kind === 'picture' && !imageFile) {
        throw new Error('Add a picture file')
      }
      if (kind === 'song') {
        if (!audioFile) throw new Error('Add a song file')
        checkFile(audioFile, MAX_AUDIO_BYTES, 'audio/', 'song')
        seconds = await readAudioSeconds(audioFile)
      }
      if (kind === 'film') {
        if (!videoFile) throw new Error('Add a film file')
        checkFile(videoFile, MAX_VIDEO_BYTES, 'video/', 'film')
      }
      const imageStorageId = imageFile
        ? ((await upload(imageFile, 'image/jpeg')) as Id<'_storage'>)
        : undefined
      const audioStorageId =
        kind === 'song' && audioFile
          ? ((await upload(audioFile, 'audio/mpeg')) as Id<'_storage'>)
          : undefined
      const videoStorageId =
        kind === 'film' && videoFile
          ? ((await upload(videoFile, 'video/mp4')) as Id<'_storage'>)
          : undefined
      await addWork({
        creatorId: studio.creator.id,
        title,
        kind,
        imageStorageId,
        audioStorageId,
        videoStorageId,
        width,
        height,
        seconds,
        declare,
      })
      setTitle('')
      setImageFile(null)
      setAudioFile(null)
      setVideoFile(null)
      setDeclare(false)
      setFormKey((value) => value + 1)
      setNotice('Work added to your page.')
    } catch (caught) {
      setError(errorText(caught))
    } finally {
      setBusy(false)
    }
  }

  const makeInvite = async () => {
    setInviteError('')
    try {
      const result = (await createInvite({})) as { code: string }
      setInviteLink(`${window.location.origin}/invite/${result.code}`)
    } catch (caught) {
      setInviteError(errorText(caught))
    }
  }

  const creator = studio.creator
  return (
    <>
      <section className="studio-card glass">
        <p className="studio-kicker">Your creator page</p>
        <h1>{creator.name}</h1>
        <p className="studio-lead">
          {label(creator.medium)}, {creator.place} · {label(creator.mood)} ·{' '}
          {label(creator.genre)}
          {creator.language ? ` · ${creator.language}` : ''}
        </p>
        <p className="studio-about">{creator.about}</p>
        <div className="studio-works">
          {studio.works.length === 0 ? (
            <p className="studio-empty">
              No work yet. Add at least one picture, song or film so people can
              find you.
            </p>
          ) : (
            studio.works.map((work) => (
              <article className="studio-work" key={work.id}>
                <div className="studio-thumb">
                  {work.image ? (
                    <img src={work.image} alt="" />
                  ) : (
                    <span className="fallback">
                      <span>{work.title}</span>
                    </span>
                  )}
                </div>
                <div>
                  <p className="name">{work.title}</p>
                  <p className="kind">{label(work.kind)}</p>
                </div>
              </article>
            ))
          )}
        </div>
      </section>

      <section className="studio-card glass">
        <h2>Add work</h2>
        <p className="studio-lead">
          Pictures up to 8 MB. Songs up to 15 MB. Films up to 20 MB. Covers for
          songs and films are optional and up to 8 MB.
        </p>
        <form className="studio-form" key={formKey} onSubmit={submitWork}>
          <label>
            <span>Title</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={120}
              required
            />
          </label>
          <label>
            <span>Kind of work</span>
            <select
              value={kind}
              onChange={(event) => setKind(event.target.value as WorkKind)}
            >
              {WORK_KINDS.filter((value) => kinds.includes(value)).map(
                (value) => (
                  <option key={value} value={value}>
                    {label(value)}
                  </option>
                ),
              )}
            </select>
          </label>
          {kind === 'picture' ? (
            <label>
              <span>Picture file</span>
              <input
                type="file"
                accept="image/*"
                onChange={(event) =>
                  setImageFile(event.target.files?.[0] ?? null)
                }
                required
              />
            </label>
          ) : null}
          {kind === 'song' ? (
            <>
              <label>
                <span>Song file</span>
                <input
                  type="file"
                  accept="audio/*"
                  onChange={(event) =>
                    setAudioFile(event.target.files?.[0] ?? null)
                  }
                  required
                />
              </label>
              <label>
                <span>Cover picture (optional)</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) =>
                    setImageFile(event.target.files?.[0] ?? null)
                  }
                />
              </label>
            </>
          ) : null}
          {kind === 'film' ? (
            <>
              <label>
                <span>Film file</span>
                <input
                  type="file"
                  accept="video/*"
                  onChange={(event) =>
                    setVideoFile(event.target.files?.[0] ?? null)
                  }
                  required
                />
              </label>
              <label>
                <span>Cover picture (optional)</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) =>
                    setImageFile(event.target.files?.[0] ?? null)
                  }
                />
              </label>
            </>
          ) : null}
          <label className="check">
            <input
              type="checkbox"
              checked={declare}
              onChange={(event) => setDeclare(event.target.checked)}
            />
            <span>
              I made this work and I own its rights. This confirms that the work
              is mine.
            </span>
          </label>
          {error ? <p className="form-error">{error}</p> : null}
          {notice ? <p className="form-notice">{notice}</p> : null}
          <button className="main-action" type="submit" disabled={busy}>
            {busy ? 'Uploading…' : 'Upload work'}
          </button>
        </form>
      </section>

      <section className="studio-card glass">
        <h2>Invite a creator</h2>
        <p className="studio-lead">
          Make a link for a creator you know. They sign in with Google, open the
          link and make their own page.
        </p>
        <button className="plain" type="button" onClick={makeInvite}>
          Create invite link
        </button>
        {inviteError ? <p className="form-error">{inviteError}</p> : null}
        {inviteLink ? (
          <p className="invite-link">
            <a href={inviteLink}>{inviteLink}</a>
          </p>
        ) : null}
        {studio.invites.length > 0 ? (
          <ul className="invite-list">
            {studio.invites.map((invite) => (
              <li key={invite.code}>
                <code>{invite.code}</code> {invite.used ? 'used' : 'open'}
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </>
  )
}

interface StudioCreator {
  id: string
  name: string
  place: string
  medium: string
  genre: string
  mood: string
  language: string
  about: string
}

interface StudioWork {
  id: string
  title: string
  kind: WorkKind
  image: string | null
}

interface StudioData {
  creator: StudioCreator | null
  works: StudioWork[]
  invites: Array<{ code: string; used: boolean }>
}

function useStudioData(): StudioData | null | undefined {
  return useQuery(api.studio.studioData) as StudioData | null | undefined
}

export function StudioPage({ inviteCode }: { inviteCode: string }) {
  const studio = useStudioData()
  const { signOut } = useClerk()
  return (
    <>
      <header className="top glass">
        <span className="mark" aria-hidden="true" />
        <span className="word">Newfound</span>
        <a className="member push" href="/">
          Discover
        </a>
        <button
          className="member"
          type="button"
          onClick={() => signOut({ redirectUrl: '/' })}
        >
          Sign out
        </button>
      </header>
      <main className="studio">
        {studio === undefined || studio === null ? (
          <div className="none">
            <h2>Loading your creator page…</h2>
          </div>
        ) : studio.creator ? (
          <StudioHome
            studio={studio as StudioData & { creator: StudioCreator }}
          />
        ) : (
          <CreateProfile inviteCode={inviteCode} />
        )}
      </main>
    </>
  )
}

import { useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { GENRES, MEDIA, MOODS } from '#/catalogue/vocabulary'
import type { Medium } from '#/catalogue/vocabulary'
import { errorText } from '#/shell/errors'
import { label } from './label'
import type { StudioCreator } from './studio'

export function ProfileForm({
  creator,
  inviteCode = '',
  onSaved,
}: {
  creator?: StudioCreator
  inviteCode?: string
  onSaved?: () => void
}) {
  const createCreator = useMutation(api.studio.createCreator)
  const updateCreator = useMutation(api.studio.updateCreator)
  const [name, setName] = useState(creator?.name ?? '')
  const [place, setPlace] = useState(creator?.place ?? '')
  const [medium, setMedium] = useState((creator?.medium ?? 'music') as Medium)
  const [genre, setGenre] = useState(creator?.genre ?? GENRES.music[0] ?? '')
  const [mood, setMood] = useState<string>(creator?.mood ?? MOODS[0])
  const [language, setLanguage] = useState(creator?.language ?? '')
  const [about, setAbout] = useState(creator?.about ?? '')
  const [declare, setDeclare] = useState(false)
  const [code, setCode] = useState(inviteCode)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    const profile = {
      name,
      place,
      medium,
      genre,
      mood,
      language: language.trim() || undefined,
      about,
    }
    try {
      if (creator) await updateCreator(profile)
      else {
        await createCreator({
          ...profile,
          declare,
          inviteCode: code.trim() || undefined,
        })
      }
      onSaved?.()
    } catch (caught) {
      setError(errorText(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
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
      {creator ? null : (
        <>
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
        </>
      )}
      {error ? <p className="form-error">{error}</p> : null}
      <button className="main-action" type="submit" disabled={busy}>
        {busy ? 'Saving…' : creator ? 'Save my page' : 'Create my page'}
      </button>
    </form>
  )
}

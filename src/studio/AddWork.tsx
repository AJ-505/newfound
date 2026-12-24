import { useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import {
  MAX_AUDIO_BYTES,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
} from '../../convex/limits'
import type { WorkKind } from '../../convex/limits'
import { errorText } from '#/shell/errors'
import { checkFile, preparePicture, readAudioSeconds, sendFile } from './files'
import type { StudioCreator } from './studio'

const MAIN_FILE: Record<WorkKind, { text: string; accept: string }> = {
  picture: { text: 'Picture file, up to 8 MB', accept: 'image/*' },
  song: { text: 'Song file, up to 15 MB', accept: 'audio/*' },
  film: { text: 'Film file, up to 20 MB', accept: 'video/*' },
}

const kindFor = (medium: string): WorkKind =>
  medium === 'music' ? 'song' : medium === 'film' ? 'film' : 'picture'

async function prepare(kind: WorkKind, main: File, cover: File | null) {
  if (kind === 'song') checkFile(main, MAX_AUDIO_BYTES, 'audio/', 'song')
  if (kind === 'film') checkFile(main, MAX_VIDEO_BYTES, 'video/', 'film')
  const original = kind === 'picture' ? main : cover
  if (original) checkFile(original, MAX_IMAGE_BYTES, 'image/', 'picture')
  return {
    picture: original ? await preparePicture(original) : null,
    seconds: kind === 'song' ? await readAudioSeconds(main) : undefined,
  }
}

export function AddWork({ creator }: { creator: StudioCreator }) {
  const generateUploadUrl = useMutation(api.studio.generateUploadUrl)
  const addWork = useMutation(api.studio.addWork)
  const kind = kindFor(creator.medium)
  const [title, setTitle] = useState('')
  const [main, setMain] = useState<File | null>(null)
  const [cover, setCover] = useState<File | null>(null)
  const [declare, setDeclare] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [formKey, setFormKey] = useState(0)

  const upload = async (file: File) =>
    sendFile(await generateUploadUrl({}), file)

  const save = async (file: File) => {
    const { picture, seconds } = await prepare(kind, file, cover)
    await addWork({
      creatorId: creator.id,
      title,
      kind,
      imageStorageId: picture ? await upload(picture.file) : undefined,
      audioStorageId: kind === 'song' ? await upload(file) : undefined,
      videoStorageId: kind === 'film' ? await upload(file) : undefined,
      width: picture?.width,
      height: picture?.height,
      seconds,
      declare,
    })
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setError('')
    setNotice('')
    if (!main) return setError('Add a file')
    if (!declare) return setError('Confirm that this work is yours')
    setBusy(true)
    try {
      await save(main)
      setTitle('')
      setMain(null)
      setCover(null)
      setDeclare(false)
      setFormKey((value) => value + 1)
      setNotice('Your work is live on Discover.')
    } catch (caught) {
      setError(errorText(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="studio-card glass">
      <h2>Add work</h2>
      <form className="studio-form" key={formKey} onSubmit={submit}>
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
          <span>{MAIN_FILE[kind].text}</span>
          <input
            type="file"
            accept={MAIN_FILE[kind].accept}
            onChange={(event) => setMain(event.target.files?.[0] ?? null)}
            required
          />
        </label>
        {kind === 'picture' ? null : (
          <label>
            <span>Cover picture (optional), up to 8 MB</span>
            <input
              type="file"
              accept="image/*"
              onChange={(event) => setCover(event.target.files?.[0] ?? null)}
            />
          </label>
        )}
        <label className="check">
          <input
            type="checkbox"
            checked={declare}
            onChange={(event) => setDeclare(event.target.checked)}
          />
          <span>I made this work and I own its rights.</span>
        </label>
        {error ? <p className="form-error">{error}</p> : null}
        {notice ? <p className="form-notice">{notice}</p> : null}
        <button className="main-action" type="submit" disabled={busy}>
          {busy ? 'Uploading…' : 'Upload work'}
        </button>
      </form>
    </section>
  )
}

import { useState } from 'react'
import { useAction } from 'convex/react'
import { api } from '../../convex/_generated/api'
import type { FillFields } from '../../convex/links'
import { errorText } from '#/shell/errors'

const hasFields = (fields: FillFields) =>
  Boolean(
    fields.name ||
    fields.place ||
    fields.about ||
    fields.medium ||
    fields.genre ||
    fields.language ||
    fields.links.length > 0,
  )

export function FillFromLink({
  onFields,
}: {
  onFields: (fields: FillFields) => void
}) {
  const fillFromLink = useAction(api.context.fillFromLink)
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')

  const fill = async () => {
    if (busy || !url.trim()) return
    setBusy(true)
    setError('')
    setNote('')
    try {
      const { fields } = await fillFromLink({ url })
      if (hasFields(fields)) {
        onFields(fields)
        setNote('Check the fields we filled, then save.')
      } else {
        setNote(
          'We could not find details on that page. Fill the form by hand.',
        )
      }
    } catch (caught) {
      const text = errorText(caught)
      if (/not open yet/i.test(text)) setNote(text)
      else setError(text)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="studio-fill">
      <label>
        <span>Fill from a link (optional)</span>
        <div className="studio-fill-row">
          <input
            type="url"
            value={url}
            maxLength={300}
            placeholder="Instagram, X, Audiomack, Spotify, Behance or your site"
            onChange={(event) => setUrl(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return
              event.preventDefault()
              void fill()
            }}
          />
          <button
            className="plain"
            type="button"
            disabled={busy || !url.trim()}
            onClick={() => void fill()}
          >
            {busy ? 'Checking the link…' : 'Fill from this link'}
          </button>
        </div>
      </label>
      <p className="form-note">
        Reads your public page with Context.dev. No changes are saved until you
        press Save.
      </p>
      {error ? <p className="form-error">{error}</p> : null}
      {note ? <p className="form-notice">{note}</p> : null}
    </div>
  )
}

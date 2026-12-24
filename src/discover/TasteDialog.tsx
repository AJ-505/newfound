import { useEffect, useRef, useState } from 'react'
import { GENRES, MEDIA, MOODS } from '#/catalogue/vocabulary'
import type { Interests } from '#/catalogue/vocabulary'

export function TasteDialog({
  interests,
  onClose,
  onSave,
  onSignOut,
}: {
  interests: Interests
  onClose: () => void
  onSave: (interests: Interests) => void
  onSignOut: () => void
}) {
  const ref = useRef<HTMLDialogElement | null>(null)
  const [draft, setDraft] = useState<Interests>(interests)

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  const toggle = (field: keyof Interests, value: string) => {
    setDraft((current) => ({
      ...current,
      [field]: current[field].includes(value)
        ? current[field].filter((item) => item !== value)
        : [...current[field], value],
    }))
  }

  const genres = [...new Set(Object.values(GENRES).flat())].sort()
  const moods = [...MOODS]
  const choices: Array<{
    field: keyof Interests
    title: string
    values: readonly string[]
  }> = [
    { field: 'medium', title: 'Kinds of work', values: MEDIA },
    { field: 'mood', title: 'Moods', values: moods },
    { field: 'genre', title: 'Styles', values: genres },
  ]

  return (
    <dialog
      id="taste"
      ref={ref}
      className="glass"
      aria-label="Your taste"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close()
      }}
    >
      <div className="dialog-body">
        <h2>Your taste</h2>
        <p>
          Choose what you like. Newfound saves this to your account and learns
          from what you play and like.
        </p>
        {choices.map(({ field, title, values }) => (
          <fieldset key={field}>
            <legend>{title}</legend>
            <div className="checks">
              {values.map((value) => (
                <label className="check" key={value}>
                  <input
                    type="checkbox"
                    checked={draft[field].includes(value)}
                    onChange={() => toggle(field, value)}
                  />
                  <span>{value.charAt(0).toUpperCase() + value.slice(1)}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <div className="dialog-actions">
          <button
            className="main-action"
            type="button"
            onClick={() => {
              onSave(draft)
              onClose()
            }}
          >
            Save
          </button>
          <button className="plain" type="button" onClick={onClose}>
            Close
          </button>
          <button className="plain" type="button" onClick={onSignOut}>
            Sign out
          </button>
          <a className="quiet-link" href="/account">
            Your account
          </a>
        </div>
      </div>
    </dialog>
  )
}

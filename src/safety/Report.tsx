import { useState } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { errorText } from '#/shell/errors'

type Target = { workId: string } | { creatorId: string }

const WORDS = {
  work: {
    start: 'Report this work',
    thanks: 'Thank you. We will look at this work.',
    reasons: [
      { reason: 'not-theirs', text: 'This is not their work' },
      { reason: 'harmful', text: 'It is harmful' },
      { reason: 'other', text: 'Something else' },
    ],
  },
  creator: {
    start: 'Report this creator',
    thanks: 'Thank you. We will look at this creator.',
    reasons: [
      { reason: 'not-theirs', text: 'This is not the real person' },
      { reason: 'harmful', text: 'The page is harmful' },
      { reason: 'other', text: 'Something else' },
    ],
  },
} as const

type Reason = (typeof WORDS)['work' | 'creator']['reasons'][number]['reason']

export function Report({ target }: { target: Target }) {
  const reportWork = useMutation(api.moderation.report)
  const reportCreator = useMutation(api.moderation.reportCreator)
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const words = 'workId' in target ? WORDS.work : WORDS.creator

  const send = async (reason: Reason) => {
    try {
      if ('workId' in target) await reportWork({ ...target, reason })
      else await reportCreator({ ...target, reason })
      setMessage(words.thanks)
    } catch (error) {
      setMessage(errorText(error))
    }
  }

  if (message) return <p className="credit">{message}</p>
  if (!open) {
    return (
      <button className="report" type="button" onClick={() => setOpen(true)}>
        {words.start}
      </button>
    )
  }
  return (
    <div className="report-reasons">
      {words.reasons.map(({ reason, text }) => (
        <button
          className="plain"
          key={reason}
          type="button"
          onClick={() => void send(reason)}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

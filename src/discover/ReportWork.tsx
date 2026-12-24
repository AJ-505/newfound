import { useState } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { errorText } from '#/shell/errors'

const REASONS = [
  { reason: 'not-theirs', text: 'This is not their work' },
  { reason: 'harmful', text: 'It is harmful' },
  { reason: 'other', text: 'Something else' },
] as const

export function ReportWork({ workId }: { workId: string }) {
  const report = useMutation(api.moderation.report)
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')

  const send = async (reason: (typeof REASONS)[number]['reason']) => {
    try {
      await report({ workId, reason })
      setMessage('Thank you. We will look at this work.')
    } catch (error) {
      setMessage(errorText(error))
    }
  }

  if (message) return <p className="credit">{message}</p>
  if (!open) {
    return (
      <button className="report" type="button" onClick={() => setOpen(true)}>
        Report this work
      </button>
    )
  }
  return (
    <div className="report-reasons">
      {REASONS.map(({ reason, text }) => (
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

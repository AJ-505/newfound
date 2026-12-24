import { useState } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { errorText } from '#/shell/errors'
import type { Studio } from './studio'

export function InviteCreator({ invites }: { invites: Studio['invites'] }) {
  const createInvite = useMutation(api.studio.createInvite)
  const [link, setLink] = useState('')
  const [error, setError] = useState('')

  const makeInvite = async () => {
    setError('')
    try {
      const { code } = await createInvite({})
      setLink(`${window.location.origin}/invite/${code}`)
    } catch (caught) {
      setError(errorText(caught))
    }
  }

  return (
    <section className="studio-card glass">
      <h2>Invite a creator</h2>
      <p className="studio-lead">
        Make a link for a creator you know. They sign in with Google, open the
        link and make their own page.
      </p>
      <button className="plain" type="button" onClick={makeInvite}>
        Create invite link
      </button>
      {error ? <p className="form-error">{error}</p> : null}
      {link ? (
        <p className="invite-link">
          <a href={link}>{link}</a>
        </p>
      ) : null}
      {invites.length > 0 ? (
        <ul className="invite-list">
          {invites.map((invite) => (
            <li key={invite.code}>
              <code>{invite.code}</code> {invite.used ? 'used' : 'open'}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

import { useState } from 'react'
import { useClerk, useUser } from '@clerk/tanstack-react-start'
import { useAction, useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { errorText } from '#/shell/errors'
import { GiftSettings } from '#/gifts/GiftSettings'
import { PageFrame } from '#/shell/PageFrame'
import { removeSignIn } from './removeSignIn'

type Step = 'idle' | 'asking' | 'deleting'

function DeleteAccount() {
  const deleteEverything = useMutation(api.account.deleteEverything)
  const stopMembership = useAction(api.membership.stop)
  const { signOut } = useClerk()
  const [step, setStep] = useState<Step>('idle')
  const [error, setError] = useState('')

  const remove = async () => {
    setStep('deleting')
    setError('')
    try {
      await stopMembership({})
      while (!(await deleteEverything({})).finished);
      await removeSignIn()
    } catch (caught) {
      setError(errorText(caught))
      setStep('asking')
      return
    }
    await signOut().catch(() => undefined)
    window.location.assign('/')
  }

  if (step === 'idle') {
    return (
      <button className="plain" type="button" onClick={() => setStep('asking')}>
        Delete my account
      </button>
    )
  }
  return (
    <>
      <p className="studio-about">
        This cannot be undone. Do you want to delete everything?
      </p>
      {error ? <p className="form-error">{error}</p> : null}
      <div className="actions">
        <button
          className="main-action"
          type="button"
          disabled={step === 'deleting'}
          onClick={() => void remove()}
        >
          {step === 'deleting' ? 'Deleting…' : 'Delete everything'}
        </button>
        <button
          className="plain"
          type="button"
          disabled={step === 'deleting'}
          onClick={() => setStep('idle')}
        >
          Keep my account
        </button>
      </div>
    </>
  )
}

export function AccountPage() {
  const { user } = useUser()
  const { signOut } = useClerk()
  return (
    <PageFrame
      controls={
        <button
          className="member"
          type="button"
          onClick={() => void signOut({ redirectUrl: '/' })}
        >
          Sign out
        </button>
      }
    >
      <section className="studio-card glass">
        <h1>Your account</h1>
        <p className="studio-lead">
          {user?.primaryEmailAddress
            ? `You are signed in as ${user.primaryEmailAddress.emailAddress}.`
            : 'You are signed in.'}{' '}
          Read <a href="/rules">what we save</a>.
        </p>
      </section>
      <GiftSettings />
      <section className="studio-card glass">
        <h2>Delete your account</h2>
        <p className="studio-lead">
          This deletes your likes, your interests, your history, your creator
          page and every file that you added. It also stops your membership. We
          keep the amounts of payments, without your name.
        </p>
        <DeleteAccount />
      </section>
    </PageFrame>
  )
}

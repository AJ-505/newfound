import { useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation, usePaginatedQuery, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { errorText } from '#/shell/errors'
import type { Studio, StudioCreator } from './studio'

const day = (at: number) =>
  new Date(at).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

export function CircleStudio({
  creator,
  works,
}: {
  creator: StudioCreator
  works: Studio['works']
}) {
  const mine = useQuery(api.circle.mine)
  const saveCircle = useMutation(api.circle.save)
  const addPost = useMutation(api.circle.addPost)
  const removePost = useMutation(api.circle.removePost)
  const { results, status, loadMore } = usePaginatedQuery(
    api.circle.posts,
    { creatorId: creator.id },
    { initialNumItems: 10 },
  )
  const [pitchDraft, setPitch] = useState<string | null>(null)
  const [monthlyDraft, setMonthly] = useState<string | null>(null)
  const [body, setBody] = useState('')
  const [workId, setWorkId] = useState('')
  const [busy, setBusy] = useState(false)
  const [postBusy, setPostBusy] = useState(false)
  const [error, setError] = useState('')
  const [postError, setPostError] = useState('')
  const [notice, setNotice] = useState('')
  const [postNotice, setPostNotice] = useState('')
  const pitch = pitchDraft ?? mine?.pitch ?? ''
  const monthly = monthlyDraft ?? mine?.monthlyRaw ?? '2000'

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await saveCircle({ pitch, monthly })
      setNotice('Your circle is saved. Fans can join from your creator page.')
    } catch (caught) {
      setError(errorText(caught))
    } finally {
      setBusy(false)
    }
  }

  const publish = async (event: FormEvent) => {
    event.preventDefault()
    if (postBusy) return
    setPostBusy(true)
    setPostError('')
    setPostNotice('')
    try {
      await addPost({ body, workId: workId || undefined })
      setBody('')
      setWorkId('')
      setPostNotice('Post published for your circle members.')
    } catch (caught) {
      setPostError(errorText(caught))
    } finally {
      setPostBusy(false)
    }
  }

  const remove = async (postId: string) => {
    setPostError('')
    try {
      await removePost({ postId })
    } catch (caught) {
      setPostError(errorText(caught))
    }
  }

  return (
    <section className="studio-card glass">
      <p className="studio-kicker">Creator circle</p>
      <h2>Your circle</h2>
      <p className="studio-lead">
        Fans can join your circle for a monthly or yearly pass. Only members
        read the posts you write here. You set the monthly amount in naira.
      </p>
      <form className="studio-form" onSubmit={save}>
        <label>
          <span>Circle pitch</span>
          <textarea
            value={pitch}
            maxLength={200}
            rows={3}
            placeholder="What do members get, and why should they join?"
            onChange={(event) => setPitch(event.target.value)}
          />
        </label>
        <label>
          <span>Monthly amount in naira</span>
          <input
            value={monthly}
            inputMode="decimal"
            onChange={(event) => setMonthly(event.target.value)}
          />
        </label>
        <p className="circle-note">
          From ₦1,000 to ₦100,000 a month. Yearly is 10 times the monthly
          amount, so members get 12 months for the price of 10.
        </p>
        {error ? <p className="form-error">{error}</p> : null}
        {notice ? <p className="form-notice">{notice}</p> : null}
        <div className="actions">
          <button className="main-action" type="submit" disabled={busy}>
            {busy ? 'Saving…' : mine ? 'Save circle' : 'Create circle'}
          </button>
        </div>
      </form>
      {mine ? (
        <>
          <p className="studio-seen">
            {mine.memberCount} {mine.memberCount === 1 ? 'member' : 'members'} ·
            founding places used {mine.foundingCount} of {mine.foundingLimit}
          </p>
          <form className="studio-form" onSubmit={publish}>
            <label>
              <span>New members-only post</span>
              <textarea
                value={body}
                maxLength={1200}
                rows={4}
                required
                placeholder="Write to your circle."
                onChange={(event) => setBody(event.target.value)}
              />
            </label>
            <label>
              <span>Attach one of your works (optional)</span>
              <select
                value={workId}
                onChange={(event) => setWorkId(event.target.value)}
              >
                <option value="">No work</option>
                {works.map((work) => (
                  <option key={work.id} value={work.id}>
                    {work.title}
                  </option>
                ))}
              </select>
            </label>
            {postError ? <p className="form-error">{postError}</p> : null}
            {postNotice ? <p className="form-notice">{postNotice}</p> : null}
            <div className="actions">
              <button className="main-action" type="submit" disabled={postBusy}>
                {postBusy ? 'Publishing…' : 'Publish post'}
              </button>
            </div>
          </form>
          <div className="circle-posts">
            <h3>Your posts</h3>
            {results.length === 0 ? (
              <p className="studio-empty">No posts yet.</p>
            ) : null}
            {results.map((post) =>
              post.locked ? null : (
                <article className="circle-post" key={post.id}>
                  <p className="circle-post-meta">{day(post.createdAt)}</p>
                  <p className="circle-post-body">{post.body}</p>
                  {post.work ? (
                    <p className="kind">Attached: {post.work.title}</p>
                  ) : null}
                  <button
                    className="plain"
                    type="button"
                    onClick={() => void remove(post.id)}
                  >
                    Remove post
                  </button>
                </article>
              ),
            )}
            {status === 'CanLoadMore' ? (
              <button
                className="plain"
                type="button"
                onClick={() => loadMore(10)}
              >
                Load more posts
              </button>
            ) : null}
          </div>
        </>
      ) : null}
    </section>
  )
}

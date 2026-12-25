import React, { useEffect, useState } from 'react'

const day = (d) => new Date(d).toLocaleDateString()
const link = (t) => <a href={`#/topic/${t.slug}`}>{t.name}</a>

export function Bookmark({ sb, guest, topicId }) {
  const [on, setOn] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    guest().then(() => sb.from('bookmarks').select('topic_id').eq('topic_id', topicId))
      .then(({ data, error }) => error ? setError(error.message) : setOn(data.length > 0))
      .catch((e) => setError(e.message))
  }, [topicId])
  async function toggle() {
    if (busy || on === null) return
    setBusy(true)
    const table = sb.from('bookmarks')
    try {
      const { error } = on ? await table.delete().eq('topic_id', topicId) : await table.insert({ topic_id: topicId })
      if (error) setError(error.message)
      else { setOn(!on); setError('') }
    } catch (e) {
      setError(e?.message || 'Could not update this bookmark.')
    } finally {
      setBusy(false)
    }
  }
  return <>
    <button type="button" className="quiet" aria-pressed={!!on} disabled={on === null || busy} onClick={toggle}>{busy ? 'Saving…' : on ? 'Remove bookmark' : 'Bookmark topic'}</button>
    {error && <p role="alert">{error}</p>}
  </>
}

export default function Dashboard({ sb, guest }) {
  const [data, setData] = useState(null)
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  useEffect(() => {
    async function load() {
      await guest()
      const topic = 'topics(name,slug,categories(subjects(name)))'
      const results = await Promise.all([
        sb.from('profiles').select('display_name').maybeSingle(),
        sb.from('user_topic_mastery').select(`mastery_score,updated_at,${topic}`).order('updated_at', { ascending: false }),
        sb.from('bookmarks').select(topic).order('created_at', { ascending: false }),
        sb.from('assessment_sessions').select(`id,status,questions_answered,correct_answers,started_at,${topic}`).order('started_at', { ascending: false }).limit(10),
        sb.from('practice_sessions').select(`id,attempted,correct,updated_at,completed_at,${topic}`).order('updated_at', { ascending: false }).limit(10),
      ])
      const failed = results.find((r) => r.error)
      if (failed) throw failed.error
      const [profile, mastery, bookmarks, assessments, practice] = results.map((r) => r.data)
      setName(profile?.display_name || '')
      setData({ mastery, bookmarks, assessments, practice })
    }
    load().catch((e) => setMessage(e.message))
  }, [])

  async function save(event) {
    event.preventDefault()
    setMessage('')
    try {
      const { data: auth, error: authError } = await sb.auth.getUser()
      if (authError) throw authError
      if (!auth.user) throw new Error('Your session has expired. Reload the page and try again.')
      const { error } = await sb.from('profiles').upsert({ user_id: auth.user.id, display_name: name.trim() })
      if (error) throw error
      setMessage('Name saved.')
    } catch (e) {
      setMessage(e?.message || 'Could not save your display name.')
    }
  }

  const list = (title, rows, empty, render) => <section>
    <h2>{title}</h2>
    {rows.length ? <ul>{rows.filter((r) => r.topics).map((r, i) => <li key={r.id || i}>{render(r)}</li>)}</ul> : <p>{empty}</p>}
  </section>

  return <>
    <h1>My learning</h1>
    {message && <p role="status">{message}</p>}
    {!data ? !message && <p>Loading your progress…</p> : <>
      <form onSubmit={save}>
        <label>Display name<input required maxLength={50} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <button disabled={!name.trim()}>Save name</button>
      </form>
      {list('Topic mastery', data.mastery, 'Start an assessment to see mastery here.', (r) => <>
        {link(r.topics)} ({r.topics.categories?.subjects?.name}): {r.mastery_score}%
        <progress max="100" value={r.mastery_score} aria-label={`${r.topics.name} mastery`} />
      </>)}
      {list('Bookmarks', data.bookmarks, 'Bookmark a topic to find it here.', (r) => link(r.topics))}
      {list('Recent assessments', data.assessments, 'No assessments yet.', (r) => <>{link(r.topics)}: {r.correct_answers}/{r.questions_answered} correct, {r.status}, {day(r.started_at)}</>)}
      {list('Practice history', data.practice, 'No practice yet.', (r) => <>{link(r.topics)}: {r.correct} correct, {r.attempted - r.correct} incorrect, {r.completed_at ? `completed ${day(r.completed_at)}` : `last studied ${day(r.updated_at)}`}</>)}
    </>}
  </>
}

import React, { useEffect, useState } from 'react'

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

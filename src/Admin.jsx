import React, { useEffect, useState } from 'react'
import { prepareTopic } from './topicJson.js'

const blank = { name: '', description: '', difficulty: 'Introductory', subject: 'Mathematics', category: '', unit: '', grades: [], objectives: [], prerequisites: [], lesson: '', questions: [] }
const wide = { width: '100%' }

// Access is enforced by RLS and the admin_* functions, not by this page.
export function Admin({ sb }) {
  const [list, setList] = useState(null)
  const [slug, setSlug] = useState('')
  const [d, setD] = useState(null)
  const [msg, setMsg] = useState('Checking access…')
  const [find, setFind] = useState('')

  async function refresh() {
    const role = await sb.rpc('is_admin')
    if (role.error || !role.data) return setMsg('Administrator access required. Sign in on the main site with an admin account.' + (role.error ? ` (${role.error.message})` : ''))
    const [a, b] = await Promise.all([sb.from('topics').select('slug,name,published,archived_at'), sb.from('topic_drafts').select('slug,data')])
    if (a.error || b.error) return setMsg((a.error || b.error).message)
    const all = {}
    a.data.forEach((t) => { all[t.slug] = { ...t, state: t.archived_at ? 'Archived' : t.published ? 'Published' : 'Unpublished' } })
    b.data.forEach((x) => { all[x.slug] = { ...all[x.slug], slug: x.slug, name: all[x.slug]?.name || x.data.name, draft: x.data } })
    setList(Object.values(all).sort((x, y) => (x.name || '').localeCompare(y.name || '')))
    setMsg('')
  }
  useEffect(() => { if (sb) refresh(); else setMsg('Supabase is not configured.') }, [])

  async function open(x) {
    if (x.draft) { setSlug(x.slug); return setD({ ...blank, ...x.draft }) }
    const r = await sb.rpc('admin_load_topic', { p_slug: x.slug })
    if (r.error) return setMsg(r.error.message)
    setSlug(x.slug); setD(r.data); setMsg('')
  }
  async function act(kind) {
    const ready = prepareTopic(d)
    if ((kind === 'save' || kind === 'publish') && ready.errors.length) return setMsg(ready.errors.join('; '))
    setMsg('Working…')
    let r
    if (kind === 'save' || kind === 'publish') r = await sb.from('topic_drafts').upsert({ slug, data: ready.data, updated_at: new Date().toISOString() })
    if (!r?.error && kind !== 'save') r = await sb.rpc(kind === 'publish' ? 'admin_publish' : 'admin_hide_topic', kind === 'publish' ? { p_slug: slug } : { p_slug: slug, p_archive: kind === 'archive' })
    if (r.error) return setMsg(r.error.message)
    if (ready.data && (kind === 'save' || kind === 'publish')) setD(ready.data)
    await refresh(); setMsg({ save: 'Draft saved. Students see no change.', publish: 'Published.', unpublish: 'Unpublished.', archive: 'Archived.' }[kind])
  }

  const set = (k, v) => setD((x) => ({ ...x, [k]: v }))
  const setQ = (i, k, v) => set('questions', d.questions.map((q, j) => j === i ? { ...q, [k]: v } : q))
  const input = (label, value, onChange, rows) => <label style={{ display: 'block', margin: '8px 0' }}>{label}{React.createElement(rows ? 'textarea' : 'input', { value, rows, style: wide, onChange: (e) => onChange(e.target.value) })}</label>
  const select = (label, value, options, onChange) => <label>{label} <select value={value} onChange={(e) => onChange(e.target.value)}>{options.map((o) => <option key={o}>{o}</option>)}</select> </label>
  const addQ = (from) => set('questions', [...d.questions, { pool: 'practice', kind: 'choice', difficulty: 1, prompt: '', options: [], answer: '', explanation: '', ...from, id: crypto.randomUUID() }])

  return <main style={{ maxWidth: 800, margin: '0 auto', padding: 16 }}>
    <p><a href="#/">Back to site</a></p>
    <h1>Curriculum admin</h1>
    <p role="status">{msg}</p>
    {list && !d && <>
      <button className="chip" onClick={() => {
        const s = prompt('URL slug for the new topic (lowercase-with-hyphens)')
        if (!s) return
        if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s)) return setMsg('Use lowercase letters, numbers and hyphens.')
        if (list.some((x) => x.slug === s)) return setMsg('That slug already exists.')
        setSlug(s); setD(blank); setMsg('')
      }}>New topic</button>
      {input('Search', find, setFind)}
      <ul>{list.filter((x) => `${x.name} ${x.slug} ${x.state || ''} ${x.draft ? 'draft' : ''}`.toLowerCase().includes(find.toLowerCase())).map((x) => <li key={x.slug}><button className="chip" onClick={() => open(x)}>{x.name || x.slug}</button> {x.state}{x.draft ? ' · has draft' : ''}</li>)}</ul>
    </>}
    {d && <>
      <button className="chip" onClick={() => { if (confirm('Leave the editor? Unsaved edits will be lost.')) { setD(null); setMsg('') } }}>All topics</button>{' '}
      <button className="chip" onClick={async () => {
        if (!confirm('Discard the saved draft? Published content is not affected.')) return
        const r = await sb.from('topic_drafts').delete().eq('slug', slug)
        if (r.error) return setMsg(r.error.message)
        setD(null); await refresh(); setMsg('Draft discarded.')
      }}>Discard draft</button>
      <h2>{slug}</h2>
      <details open><summary>Basics</summary>
        {input('Title', d.name, (v) => set('name', v))}
        {input('Description', d.description, (v) => set('description', v), 2)}
        {select('Subject', d.subject, ['Mathematics', 'English', 'Science', 'Spanish'], (v) => set('subject', v))}
        {select('Difficulty', d.difficulty, ['Introductory', 'Intermediate', 'Advanced'], (v) => set('difficulty', v))}
        {input('Category (existing name, or a new one)', d.category, (v) => set('category', v))}
        {input('Unit (existing name, or a new one)', d.unit, (v) => set('unit', v))}
        <p>Grades: {Array.from({ length: 13 }, (_, g) => <label key={g}><input type="checkbox" checked={d.grades.includes(g)} onChange={() => set('grades', d.grades.includes(g) ? d.grades.filter((x) => x !== g) : [...d.grades, g])} />{g || 'K'} </label>)}</p>
        {input('Objectives, one per line (3 to 5)', d.objectives.join('\n'), (v) => set('objectives', v.split('\n')), 5)}
        {input('Prerequisite slugs, comma separated', d.prerequisites.join(', '), (v) => set('prerequisites', v.split(',').map((x) => x.trim()).filter(Boolean)))}
      </details>
      <details><summary>Lesson and worked examples</summary>{input('Plain text', d.lesson, (v) => set('lesson', v), 18)}</details>
      <details><summary>Questions ({d.questions.filter((q) => q.pool === 'practice').length} practice, {d.questions.filter((q) => q.pool === 'assessment').length} assessment)</summary>
        {d.questions.map((q, i) => <fieldset key={q.id}><legend>Question {i + 1}</legend>
          {select('Pool', q.pool, ['practice', 'assessment'], (v) => setQ(i, 'pool', v))}
          {select('Type', q.kind, ['choice', 'number', 'text'], (v) => setQ(i, 'kind', v))}
          {select('Difficulty (1-3)', q.difficulty, [1, 2, 3], (v) => setQ(i, 'difficulty', Number(v)))}
          {input('Prompt', q.prompt, (v) => setQ(i, 'prompt', v), 2)}
          {q.kind === 'choice' && input('Choices, one per line', q.options.join('\n'), (v) => setQ(i, 'options', v.split('\n')), 4)}
          {input('Correct answer', q.answer, (v) => setQ(i, 'answer', v))}
          {input('Explanation', q.explanation, (v) => setQ(i, 'explanation', v), 2)}
          <button className="chip" onClick={() => addQ(q)}>Duplicate</button>{' '}
          <button className="chip" onClick={() => confirm('Remove this question? Previously published questions cannot be removed.') && set('questions', d.questions.filter((_, j) => j !== i))}>Remove</button>
        </fieldset>)}
        <button className="chip" onClick={() => addQ()}>Add question</button>
      </details>
      <details><summary>Preview</summary><h2>{d.name}</h2><p>{d.description}</p><ul>{d.objectives.map((o, i) => <li key={i}>{o}</li>)}</ul><div className="lesson">{d.lesson}</div>
        {d.questions.map((q) => <div key={q.id}><p>{q.prompt}</p>{q.kind === 'choice' && <ul>{q.options.map((o, i) => <li key={i}>{o}</li>)}</ul>}</div>)}</details>
      <details><summary>Export or import JSON (includes answers)</summary>
        {input('Copy to export. Paste a full export to import.', JSON.stringify(d), (v) => {
          try { const { errors, data } = prepareTopic(JSON.parse(v)); if (errors.length) return setMsg(errors.join('; ')); setD(data); setMsg('Imported. Check the preview, then save.') } catch { setMsg('That is not valid JSON.') }
        }, 4)}
      </details>
      <p>{['save', 'publish', 'unpublish', 'archive'].map((k) => <button key={k} className="chip" onClick={() => (k === 'save' || confirm(`${k} this topic?`)) && act(k)}>{k === 'save' ? 'Save draft' : k[0].toUpperCase() + k.slice(1)}</button>)}</p>
      <p role="status">{msg}</p>
    </>}
  </main>
}

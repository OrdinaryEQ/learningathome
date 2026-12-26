import React, { useState } from 'react'
import { pref } from './data.js'
import { Icon, Ring } from './icons.jsx'

export const NAV = [['dashboard', 'Dashboard', 'Home'], ['explore', 'Explore', 'Explore'], ['learning', 'My Learning', 'Learning'], ['progress', 'Progress', 'Progress'], ['achievements', 'Achievements', 'Awards'], ['settings', 'Settings', 'Settings']]
const SUBJECTS = {
  Mathematics: ['Numbers, patterns and problem solving.'],
  English: ['Reading, writing and language.'],
  Science: ['How the natural world works.'],
  Spanish: ['Vocabulary, grammar and conversation.'],
}
const subjectOf = (t) => t.categories?.subjects?.name || 'Other'
const day = (d) => new Date(d).toLocaleDateString()
const average = (topics, d) => topics.length ? Math.round(topics.reduce((n, t) => n + (d.mastery.find((m) => m.topic_id === t.id)?.mastery_score || 0), 0) / topics.length) : 0

const Panel = ({ title, children, wide, kind = '' }) => <section className={`panel ${kind}${wide ? ' wide' : ''}`}><h2>{title}</h2>{children}</section>
const Empty = ({ children }) => <div className="empty"><Icon n="learning" /><p>{children}</p><a href="#/explore">Browse topics</a></div>
const Bar = ({ label, value }) => <label className="bar"><span>{label}</span><span>{value}%</span><progress max="100" value={value} /></label>
const LEVELS = { introductory: 1, beginner: 1, easy: 1, intermediate: 2, medium: 2, advanced: 3, hard: 3 }
export const Level = ({ value }) => { const n = LEVELS[String(value).toLowerCase()]; return <span className="level">{n && <span aria-hidden="true">{[1, 2, 3].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}</span>}{value}</span> }

function Topics({ list, d, empty }) {
  if (!list.length) return <Empty>{empty}</Empty>
  return <ul className="topics">{list.map((t) => {
    const m = d.mastery.find((x) => x.topic_id === t.id)?.mastery_score
    const done = d.assessments.some((a) => a.topic_id === t.id && a.status === 'completed') && m > 0
    return <li key={t.id} data-s={subjectOf(t)}><a href={`#/topic/${t.slug}`}>
      <span className="emblem"><Icon n={subjectOf(t)} /></span>
      <span><b>{t.name}</b><small>{t.categories?.name}</small><Level value={t.difficulty} />{done || m >= 100 ? <span className="badge">Completed</span> : null}{d.bookmarks.some((b) => b.topic_id === t.id) && <span className="badge">Saved</span>}</span>
      {m != null && <Ring value={m} label={`${m}% mastery`} />}</a></li>
  })}</ul>
}

function derive(d, topics) {
  const byId = (rows) => [...new Set(rows.map((r) => r.topic_id))].map((id) => topics.find((t) => t.id === id)).filter(Boolean)
  const events = [...d.practice.map((r) => ({ ...r, at: r.updated_at, kind: 'Practice' })), ...d.assessments.map((r) => ({ ...r, at: r.started_at, kind: 'Assessment' }))].sort((a, b) => new Date(b.at) - new Date(a.at))
  const done = byId(d.mastery.filter((m) => m.mastery_score >= 100 || (m.mastery_score > 0 && d.assessments.some((a) => a.topic_id === m.topic_id && a.status === 'completed'))))
  const recent = byId(events)
  return {
    events, done, recent,
    going: recent.filter((t) => !done.includes(t)),
    saved: byId(d.bookmarks),
    review: byId(d.mastery.filter((m) => m.mastery_score < 60)),
    subjects: [...new Set([...Object.keys(SUBJECTS), ...topics.map(subjectOf)])],
  }
}

const History = ({ rows, topics }) => rows.length ? <ul className="timeline">{rows.map((r) => <li key={r.kind + r.id}><span>{r.kind}: {topics.find((t) => t.id === r.topic_id)?.name || 'Topic'}</span><small>{day(r.at)}</small><span className="badge">{r.kind === 'Practice' ? `${r.correct}/${r.attempted}` : `${r.correct_answers}/${r.questions_answered}`} correct</span></li>)}</ul> : <Empty>Nothing recorded yet.</Empty>

const SubjectRings = ({ x, topics, d }) => <ul className="rings">{x.subjects.map((s) => {
  const list = topics.filter((t) => subjectOf(t) === s)
  return <li key={s} data-s={s}><a href={`#/explore/${encodeURIComponent(s)}`}><Ring value={average(list, d)} text={list.length ? undefined : '–'} label={`${s} mastery`} /><b>{s}</b><small>{list.length ? `${list.length} topic${list.length > 1 ? 's' : ''}` : 'No topics yet'}</small></a></li>
})}</ul>

const BADGES = [
  ['First practice set', 'Finish every question in a practice set.', (d) => d.practice.some((p) => p.completed_at)],
  ['First topic mastered', 'Master a topic in an assessment.', (d, x) => x.done.length > 0],
  ['Five topics mastered', 'Master five topics.', (d, x) => x.done.length >= 5],
  ['Subject milestone', 'Master every published topic in a subject.', (d, x, topics) => x.subjects.some((s) => { const l = topics.filter((t) => subjectOf(t) === s); return l.length && l.every((t) => x.done.includes(t)) })],
]

export function Page({ page, d, topics }) {
  const x = derive(d, topics)
  if (d.loading) return <p role="status">Loading your progress…</p>
  if (d.error) return <p role="alert">Could not load your progress: {d.error}. Reload to try again.</p>

  if (page === 'learning') return <><h1>My Learning</h1><div className="grid">
    <Panel title="In progress"><Topics d={d} list={x.going} empty="Topics you start appear here." /></Panel>
    <Panel title="Bookmarked"><Topics d={d} list={x.saved} empty="Bookmark a topic to keep it here." /></Panel>
    <Panel title="Ready to review"><Topics d={d} list={x.review} empty="No topics below 60% mastery." /></Panel>
    <Panel title="Completed"><Topics d={d} list={x.done} empty="No mastered topics yet." /></Panel>
    <Panel title="Recently studied" wide><Topics d={d} list={x.recent} empty="No study history yet." /></Panel>
  </div></>

  if (page === 'progress') return <><h1>Progress</h1><div className="grid">
    <Panel title="Overall mastery" wide><Bar label="All published topics" value={average(topics, d)} /></Panel>
    <Panel title="By subject"><SubjectRings x={x} topics={topics} d={d} /></Panel>
    <Panel title="By topic">{d.mastery.length ? d.mastery.map((m) => <Bar key={m.topic_id} label={topics.find((t) => t.id === m.topic_id)?.name || 'Topic'} value={m.mastery_score} />) : <Empty>Take an assessment to measure mastery.</Empty>}</Panel>
    <Panel title="Sessions, last 7 days" wide><ol className="week">{[6, 5, 4, 3, 2, 1, 0].map((n) => { const date = new Date(); date.setDate(date.getDate() - n); const c = x.events.filter((e) => day(e.at) === day(date)).length; return <li key={n}><b style={{ height: Math.min(c, 8) * 10 + 2 }} /><span>{c}</span><small>{date.toLocaleDateString(undefined, { weekday: 'short' })}</small></li> })}</ol></Panel>
    <Panel title="Assessment history"><History topics={topics} rows={x.events.filter((e) => e.kind === 'Assessment')} /></Panel>
    <Panel title="Needs review"><Topics d={d} list={x.review} empty="No topics below 60% mastery." /></Panel>
  </div></>

  if (page === 'achievements') return <><h1>Achievements</h1><p>Earned from your saved activity. Lesson completion and study streaks aren’t tracked yet.</p><ul className="awards">{BADGES.map(([name, how, test]) => { const got = test(d, x, topics); return <li key={name} className={got ? 'got' : ''}><i aria-hidden="true">✦</i><h2>{name}</h2><p>{how}</p><span className="badge">{got ? 'Earned' : 'Not yet earned'}</span></li> })}</ul></>

  const goal = Number(pref.get('goal', 3))
  const since = new Date(); since.setHours(0, 0, 0, 0); since.setDate(since.getDate() - ((since.getDay() + 6) % 7))
  const week = x.events.filter((e) => new Date(e.at) >= since).length
  const next = x.going[0] || x.saved[0]
  const fresh = topics.filter((t) => !x.recent.includes(t) && !x.done.includes(t)).slice(0, 4)
  const m = next && d.mastery.find((r) => r.topic_id === next.id)?.mastery_score
  return <>
    <div className="top">
      <header className="hero" data-s={next ? subjectOf(next) : ''}><p>Welcome{d.name ? `, ${d.name}` : ''}</p><h1>{next ? next.name : 'What will you learn first?'}</h1><p>{next ? `${subjectOf(next)}, ${next.categories?.name}${m != null ? `. ${m}% mastery` : ''}` : 'Pick a subject and start a topic.'}</p><a className="cta" href={next ? `#/topic/${next.slug}` : '#/explore'}>{next ? 'Continue learning' : 'Explore topics'}</a><span className="art"><Icon n={next ? subjectOf(next) : 'explore'} /></span></header>
      <Panel title="Weekly goal" kind="goal"><Ring value={week} max={goal} text={`${week}/${goal}`} label={`${week} of ${goal} sessions`} /><p>study sessions since Monday</p><a href="#/settings">Change goal</a></Panel>
    </div>
    <div className="grid">
      <Panel title="Your subjects" wide kind="plain"><SubjectRings x={x} topics={topics} d={d} /></Panel>
      <Panel title="Recommended topics" wide kind="plain"><Topics d={d} list={fresh} empty="You have tried every published topic." /></Panel>
      <Panel title="Recent activity"><History topics={topics} rows={x.events.slice(0, 4)} /></Panel>
      <Panel title="Mastery highlights" kind="dark">{d.mastery.length ? [...d.mastery].sort((a, b) => b.mastery_score - a.mastery_score).slice(0, 3).map((r) => <Bar key={r.topic_id} label={topics.find((t) => t.id === r.topic_id)?.name || 'Topic'} value={r.mastery_score} />) : <p>Take an assessment to see your strongest topics.</p>}<p>{x.done.length} mastered, {BADGES.filter((b) => b[2](d, x, topics)).length} of {BADGES.length} achievements. <a href="#/achievements">View achievements</a></p></Panel>
    </div></>
}

export function Explore({ topics, d, subject }) {
  const [q, setQ] = useState('')
  const [level, setLevel] = useState('')
  const [grade, setGrade] = useState(() => { const g = pref.get('grade', ''); return g === 'K' ? '0' : g })
  const x = derive(d, topics)
  const inSubject = topics.filter((t) => !subject || subjectOf(t) === subject)
  const shown = inSubject.filter((t) => (!level || t.difficulty === level) && (!grade || t.topic_grades?.some((g) => g.grade === Number(grade))) && `${t.name} ${t.description} ${t.categories?.name}`.toLowerCase().includes(q.trim().toLowerCase()))
  const group = (t) => `${subject ? '' : `${subjectOf(t)}: `}${t.categories?.name || 'General'}${t.units ? ` › ${t.units.name}` : ''}`
  return <>
    {subject && <nav className="crumbs" aria-label="Breadcrumb"><a href="#/explore">Explore</a> / <span>{subject}</span></nav>}
    <h1>{subject || 'Explore'}</h1>
    <div className="tiles">{x.subjects.map((s) => <a key={s} data-s={s} aria-current={subject === s ? 'true' : undefined} href={subject === s ? '#/explore' : `#/explore/${encodeURIComponent(s)}`}><Icon n={s} /><b>{s}</b><span>{SUBJECTS[s]?.[0]}</span></a>)}</div>
    <div className="find"><label><Icon n="search" /><input type="search" aria-label="Search topics" placeholder="Search topics" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      {['', ...new Set(topics.map((t) => t.difficulty))].map((v) => <button key={v} className="chip" aria-pressed={level === v} onClick={() => setLevel(v)}>{v || 'All levels'}</button>)}
      <select aria-label="Grade level" value={grade} onChange={(e) => setGrade(e.target.value)}><option value="">All grades</option>{Array.from({ length: 13 }, (_, i) => <option key={i} value={i}>{i ? `Grade ${i}` : 'Kindergarten'}</option>)}</select></div>
    <p className="soon" role="status">{shown.length} topic{shown.length === 1 ? '' : 's'}.</p>
    {shown.length ? [...new Set(shown.map(group))].map((c) => <section className="plain" key={c}><h2>{c}</h2><Topics d={d} list={shown.filter((t) => group(t) === c)} /></section>) : <Empty>No topics match. Clear the search or choose another level.</Empty>}
  </>
}

export function Preferences({ sb, name }) {
  const [value, setValue] = useState(name)
  const [msg, setMsg] = useState('')
  async function save(e) {
    e.preventDefault()
    const { data, error } = await sb.auth.getUser()
    if (error || !data.user) return setMsg(error?.message || 'Your session has expired. Reload the page.')
    const res = await sb.from('profiles').upsert({ user_id: data.user.id, display_name: value.trim() })
    setMsg(res.error ? res.error.message : 'Name saved.')
  }
  const choose = (key, fallback, label, options) => <label>{label}<select defaultValue={pref.get(key, fallback)} onChange={(e) => { pref.set(key, e.target.value); document.documentElement.dataset.text = pref.get('text', 'normal'); setMsg('Preference saved on this device.') }}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
  return <Panel title="Profile and preferences">
    <form onSubmit={save}><label>Display name<input required maxLength={50} value={value} onChange={(e) => setValue(e.target.value)} /></label><button disabled={!value.trim()}>Save name</button></form>
    {choose('grade', '', 'Grade level', [['', 'Not set'], ['K', 'Kindergarten'], ...Array.from({ length: 12 }, (_, i) => [String(i + 1), `Grade ${i + 1}`])])}
    {choose('goal', '3', 'Weekly goal', [['3', '3 sessions'], ['5', '5 sessions'], ['7', '7 sessions']])}
    {choose('text', 'normal', 'Text size', [['normal', 'Standard'], ['large', 'Large']])}
    {msg && <p role="status">{msg}</p>}
  </Panel>
}

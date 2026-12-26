import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createClient } from '@supabase/supabase-js'
import { Bookmark } from './Dashboard.jsx'
import { NAV, Page, Explore, Preferences, Level } from './pages.jsx'
import { Admin } from './Admin.jsx'
import { useLearner, pref } from './data.js'
import { Icon } from './icons.jsx'
import './style.css'
import './theme.css'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()
const sb = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey, { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null

// Recovery links land on the account page, where a new password can be set.
sb?.auth.onAuthStateChange((event) => { if (event === 'PASSWORD_RECOVERY') location.hash = '#/account' })

const client = () => {
  if (!sb) throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file.')
  return sb
}

const must = ({ data, error }) => {
  if (error) throw error
  return data
}

let guestRequest
async function guest() {
  const supabase = client()
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  if (data.session) return data.session

  // Reuse one anonymous sign-in request if multiple components initialize together.
  guestRequest ??= supabase.auth.signInAnonymously()
    .then(must)
    .then(({ session }) => session)
    .finally(() => { guestRequest = undefined })
  return guestRequest
}

async function rpc(name, args) {
  await guest()
  return must(await client().rpc(name, args))
}

function useRun() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (fn) => {
    setBusy(true)
    setError('')
    try {
      return await fn()
    } catch (err) {
      setError(err?.message || 'Something went wrong. Please try again.')
      return undefined
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, setError, run }
}

function Answer({ question, busy, onSubmit }) {
  const [value, setValue] = useState('')
  const options = Array.isArray(question.options) ? question.options : []

  return (
    <form onSubmit={(event) => { event.preventDefault(); onSubmit(value) }}>
      <fieldset disabled={busy}>
        <legend>{question.prompt}</legend>
        {options.length > 0
          ? options.map((option) => (
            <label className="answer-option" key={option}>
              <input
                type="radio"
                name={question.id}
                value={option}
                required
                checked={value === option}
                onChange={() => setValue(option)}
              />
              {option}
            </label>
          ))
          : <label className="answer-input">Your answer
            <input aria-label="Your answer" required value={value} maxLength={500} onChange={(event) => setValue(event.target.value)} />
          </label>}
        <button type="submit" disabled={!value.trim()}>Check answer</button>
      </fieldset>
    </form>
  )
}

function Feedback({ result }) {
  if (!result) return null
  return (
    <div role="status" aria-live="polite" className={result.correct ? 'feedback ok' : 'feedback no'}>
      <b>{result.correct ? '✓ Correct' : `✗ Incorrect. The answer is ${result.answer ?? 'not available'}`}</b>
      {result.explanation && <p>{result.explanation}</p>}
    </div>
  )
}

function Practice({ topicId }) {
  const [questions, setQuestions] = useState([])
  const [index, setIndex] = useState(0)
  const [result, setResult] = useState(null)
  const { busy, error, run } = useRun()
  const [sessionId, setSessionId] = useState(() => crypto.randomUUID())
  const question = questions.length ? questions[index % questions.length] : null

  async function startPractice() {
    await run(async () => {
      const { data, error: queryError } = await client()
        .from('questions')
        .select('id,kind,prompt,options,hint')
        .eq('topic_id', topicId)
        .eq('pool', 'practice')
        .order('difficulty', { ascending: true })
      if (queryError) throw queryError
      if (!data?.length) throw new Error('No practice questions are available for this topic yet.')
      setQuestions(data)
      setIndex(0)
      setResult(null)
    })
  }

  return (
    <section aria-labelledby="practice-heading">
      <h2 id="practice-heading">Practice</h2>
      <p>Practice never changes your mastery score.</p>
      {!question
        ? <button type="button" disabled={busy} onClick={startPractice}>Start practice</button>
        : <>
          <p>Question {(index % questions.length) + 1} of {questions.length}</p>
          <Answer
            key={`${question.id}-${index}`}
            question={question}
            busy={busy || Boolean(result)}
            onSubmit={(answer) => run(async () => {
              const response = await rpc('check_practice_logged', { p_session: sessionId, p_question: question.id, p_answer: answer })
              if (!response) throw new Error('This practice question could not be checked. Please reload the practice set.')
              setResult(response)
            })}
          />
          <Feedback result={result} />
          {result && <button type="button" disabled={busy} onClick={() => { setResult(null); if ((index + 1) % questions.length === 0) setSessionId(crypto.randomUUID()); setIndex((current) => current + 1) }}>Next question</button>}
        </>}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}

function Assessment({ topicId }) {
  const [mastery, setMastery] = useState(0)
  const [state, setState] = useState(null)
  const [result, setResult] = useState(null)
  const [questionVersion, setQuestionVersion] = useState(0)
  const { busy, error, run } = useRun()
  const session = state?.session
  const active = session?.status === 'active'

  useEffect(() => {
    let cancelled = false
    async function loadMastery() {
      try {
        await guest()
        const { data, error: queryError } = await client()
          .from('user_topic_mastery')
          .select('mastery_score')
          .eq('topic_id', topicId)
          .maybeSingle()
        if (queryError) throw queryError
        if (!cancelled) setMastery(data?.mastery_score ?? 0)
      } catch (err) {
        if (!cancelled) setMastery(0)
        // The assessment RPC will surface configuration/auth errors when the user starts.
        console.error('Could not load topic mastery:', err)
      }
    }
    loadMastery()
    return () => { cancelled = true }
  }, [topicId])

  async function loadAssessment() {
    await run(async () => {
      const response = await rpc('start_assessment', { p_topic: topicId })
      if (!response?.session) throw new Error('The assessment could not be loaded. Please try again.')
      setState(response)
      setMastery(response.session.ending_mastery)
      setResult(null)
      setQuestionVersion((version) => version + 1)
    })
  }

  async function submitAnswer(answer) {
    await run(async () => {
      const response = await rpc('submit_answer', {
        p_session: session.id,
        p_question: state.question.id,
        p_answer: answer,
      })
      if (!response?.session || !response?.result) throw new Error('The answer could not be confirmed. Reload the assessment before continuing.')
      setState(response)
      setResult(response.result)
      setMastery(response.result.mastery)
    })
  }

  async function stopAssessment() {
    await run(async () => {
      const response = await rpc('stop_assessment', { p_session: session.id })
      if (!response?.session) throw new Error('The assessment could not be stopped. Please reload it.')
      setState(response)
      setResult(null)
    })
  }

  async function resetMastery() {
    if (!window.confirm('Reset mastery for this topic to 0? This also stops its active assessment.')) return
    await run(async () => {
      await rpc('reset_mastery', { p_topic: topicId })
      setMastery(0)
      setState(null)
      setResult(null)
    })
  }

  return (
    <section aria-labelledby="assessment-heading">
      <h2 id="assessment-heading">Adaptive assessment</h2>
      <label className="mastery-label">Mastery: {mastery}%
        <progress max="100" value={mastery} aria-label={`Mastery ${mastery}%`} />
      </label>
      {!session && <button type="button" disabled={busy} onClick={loadAssessment}>Start or resume assessment</button>}
      {result && <Feedback result={result} />}
      {active && !result && state?.question && (
        <Answer key={`${state.question.id}-${questionVersion}`} question={state.question} busy={busy} onSubmit={submitAnswer} />
      )}
      {active && result && <button type="button" disabled={busy} onClick={() => { setResult(null); setQuestionVersion((version) => version + 1) }}>Next question</button>}
      {active && <button type="button" className="quiet" disabled={busy} onClick={stopAssessment}>Stop assessment</button>}
      {session && !active && (
        <div>
          <h3>{session.status === 'completed' ? 'Topic mastered!' : 'Assessment stopped'}</h3>
          <p>{session.correct_answers} of {session.questions_answered} correct ({session.questions_answered ? Math.round(100 * session.correct_answers / session.questions_answered) : 0}%).</p>
          <p>Mastery went from {session.starting_mastery}% to {session.ending_mastery}%.</p>
          <button type="button" disabled={busy || session.status === 'completed'} onClick={loadAssessment}>Start a new attempt</button>
        </div>
      )}
      {error && <p role="alert">{error} If the answer may have been submitted, reload the assessment to check its current state. <button type="button" onClick={loadAssessment} disabled={busy}>Reload assessment</button></p>}
      <button type="button" className="quiet" disabled={busy} onClick={resetMastery}>Reset mastery</button>
    </section>
  )
}

function Account() {
  const [user, setUser] = useState(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const { busy, error, run } = useRun()

  useEffect(() => {
    if (!sb) return undefined
    let active = true
    const { data } = sb.auth.onAuthStateChange((_event, session) => {
      if (active) setUser(session?.user ?? null)
    })

    // Email confirmation can leave the browser holding a JWT with the old
    // is_anonymous claim. Refresh outside onAuthStateChange to avoid an auth
    // callback deadlock, then use the refreshed user for the account UI.
    async function syncAccountSession() {
      const { data: current, error: sessionError } = await sb.auth.getSession()
      if (!active) return
      if (sessionError) {
        setMessage(`Could not load your account session: ${sessionError.message}`)
        return
      }
      if (!current.session) {
        setUser(null)
        return
      }

      const { data: refreshed, error: refreshError } = await sb.auth.refreshSession()
      if (!active) return
      if (refreshed?.session) {
        setUser(refreshed.user ?? refreshed.session.user)
        if (refreshed.user && !refreshed.user.is_anonymous) {
          setMessage('Your email is verified. You can now set your password.')
        }
      } else {
        // Keep the current session visible, but explain why the claim may not
        // yet have updated so the user can retry by reloading/signing in.
        setUser(current.session.user)
        if (refreshError) setMessage(`Could not refresh your account session: ${refreshError.message} Reload this page and try again.`)
      }
    }

    syncAccountSession()
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [])

  const isGuest = !user || user.is_anonymous
  const perform = (operation, successMessage) => run(async () => {
    must(await operation())
    setMessage(successMessage)
  })

  return (
    <section aria-labelledby="account-heading">
      <h2 id="account-heading">Account</h2>
      <p>{isGuest ? 'You are using a guest account. Your progress is saved on this browser and device while its session remains available. Verify an email and set a password to make the account recoverable.' : `Signed in as ${user.email || 'your account'}.`}</p>
      <label>Email
        <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      <label>Password
        <input type="password" autoComplete={isGuest ? 'new-password' : 'current-password'} minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} />
      </label>
      {isGuest && <>
        <button type="button" disabled={busy || !email.trim()} onClick={() => perform(
          async () => {
            await guest()
            return client().auth.updateUser({ email: email.trim() }, { emailRedirectTo: `${location.origin}${location.pathname}` })
          },
          'Check your email to verify the address. Return here after verification to set a password.'
        )}>Save my progress with this email</button>
        <button type="button" className="quiet" disabled={busy || !email.trim() || !password} onClick={() => {
          if (window.confirm('Signing in to an existing account switches away from this guest account. Guest progress will remain with the guest account. Continue?')) {
            perform(() => client().auth.signInWithPassword({ email: email.trim(), password }), 'Signed in successfully.')
          }
        }}>Sign in to an existing account</button>
      </>}
      {!isGuest && <>
        <button type="button" disabled={busy || password.length < 8} onClick={() => perform(() => client().auth.updateUser({ password }), 'Password updated.')}>Set password</button>
        <button type="button" className="quiet" disabled={busy} onClick={() => perform(() => client().auth.signOut(), 'Signed out.')}>Sign out</button>
      </>}
      {isGuest && <button type="button" className="quiet" disabled={busy || !email.trim()} onClick={() => perform(
        () => client().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}${location.pathname}` }),
        'If that email has an account, a reset link is on its way. Open it in this browser.'
      )}>Reset forgotten password</button>}
      {(error || message) && <p role="status">{error || message}</p>}
    </section>
  )
}

function App() {
  const [hash, setHash] = useState(location.hash)
  const [topics, setTopics] = useState(null)
  const [uid, setUid] = useState('')
  const { error, run } = useRun()
  const learner = useLearner(sb, guest, `${hash}|${uid}`)

  useEffect(() => {
    const updateHash = () => setHash(location.hash)
    window.addEventListener('hashchange', updateHash)
    const auth = sb?.auth.onAuthStateChange((_e, session) => setUid(session?.user?.id ?? ''))
    if (sb) {
      run(async () => {
        const { data, error: queryError } = await client()
          .from('topics')
          .select('id,name,slug,description,difficulty,lesson,video_url,objectives,units(name),topic_grades(grade),categories(name,subjects(name))')
          .eq('published', true)
          .order('name', { ascending: true })
        if (queryError) throw queryError
        setTopics(data || [])
      })
    }
    return () => { window.removeEventListener('hashchange', updateHash); auth?.data.subscription.unsubscribe() }
  }, [])

  const currentTopic = topics?.find((topic) => hash === `#/topic/${topic.slug}`)
  const route = hash.replace('#/', '')
  const page = route === 'account' ? 'settings' : /^(topic|explore)\//.test(route) ? 'explore' : NAV.some(([id]) => id === route) ? route : 'dashboard'

  return <>
    <nav className="side" aria-label="Main">
      <a href="#/dashboard" className="brand"><img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" />Learn at Home</a>
      {NAV.map(([id, label, short]) => <a key={id} href={`#/${id}`} aria-current={page === id ? 'page' : undefined}><Icon n={id} /><span className="long">{label}</span><span className="short">{short}</span></a>)}
      <p className="who">{learner.name || 'Guest learner'}<br />{pref.get('grade', '') && `Grade ${pref.get('grade', '')}`}</p>
    </nav>
    <main>
      {!sb
        ? <section role="alert"><h1>Finish setup</h1><p>Supabase is not configured. Copy <code>.env.example</code> to <code>.env</code>, then add your Supabase project URL and anon key.</p></section>
        : page === 'settings' ? <><h1>Settings</h1>{!learner.loading && <Preferences key={uid + learner.name} sb={sb} name={learner.name} />}<Account /></>
        : error || !topics ? <p role="status">{error ? `Could not load topics: ${error}` : 'Loading topics…'}</p>
        : currentTopic ? (
            <article className="topic" key={currentTopic.id}>
              <nav className="crumbs" aria-label="Breadcrumb"><a href="#/explore">Explore</a> / <a href={`#/explore/${encodeURIComponent(currentTopic.categories?.subjects?.name || '')}`}>{currentTopic.categories?.subjects?.name}</a> / <span>{currentTopic.categories?.name}</span></nav>
              <header className="hero" data-s={currentTopic.categories?.subjects?.name}><h1>{currentTopic.name}</h1><p>{currentTopic.description}</p><Level value={currentTopic.difficulty} /><span className="art"><Icon n={currentTopic.categories?.subjects?.name} /></span></header>
              <p>{currentTopic.units ? `Unit: ${currentTopic.units.name}. ` : ''}{currentTopic.topic_grades?.length ? `Grades: ${currentTopic.topic_grades.map((g) => g.grade || 'K').sort((a, b) => (a === 'K' ? 0 : a) - (b === 'K' ? 0 : b)).join(', ')}` : ''}</p>
              {currentTopic.objectives?.length > 0 && <ul>{currentTopic.objectives.map((o) => <li key={o}>{o}</li>)}</ul>}
              <div className="lesson">{currentTopic.lesson}</div>
              {isSafeVideoUrl(currentTopic.video_url) && <iframe title="Video explanation" src={currentTopic.video_url} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />}
              <Bookmark sb={sb} guest={guest} topicId={currentTopic.id} />
              <Practice topicId={currentTopic.id} />
              <Assessment topicId={currentTopic.id} />
            </article>
        ) : page === 'explore' ? <Explore topics={topics} d={learner} subject={route.startsWith('explore/') ? decodeURIComponent(route.slice(8)) : ''} />
        : <Page page={page} d={learner} topics={topics} />}
    </main>
  </>
}

pref.get('text') === 'large' && (document.documentElement.dataset.text = 'large')

function isSafeVideoUrl(value) {
  if (!value) return false
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:') return false
    if (['www.youtube.com', 'youtube.com'].includes(url.hostname)) return url.pathname.startsWith('/embed/')
    if (['www.youtube-nocookie.com', 'youtube-nocookie.com'].includes(url.hostname)) return url.pathname.startsWith('/embed/')
    if (url.hostname === 'player.vimeo.com') return url.pathname.startsWith('/video/')
    return false
  } catch {
    return false
  }
}

function Root() {
  const [admin, setAdmin] = useState(location.hash === '#/admin')
  useEffect(() => { const f = () => setAdmin(location.hash === '#/admin'); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return admin ? <Admin sb={sb} /> : <App />
}

createRoot(document.getElementById('root')).render(<Root />)

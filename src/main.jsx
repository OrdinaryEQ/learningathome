import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {createClient} from '@supabase/supabase-js'
import './style.css'
const sb=createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_ANON_KEY,{auth:{flowType:'pkce'}})
const must=({data,error})=>{if(error)throw error;return data}
let pending
async function guest(){
 if(must(await sb.auth.getSession()).session)return
 pending??=sb.auth.signInAnonymously().then(must).finally(()=>pending=null)
 await pending
}
const rpc=async(f,a)=>{await guest();return must(await sb.rpc(f,a))}

function useRun(){
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 const run=async fn=>{setBusy(true);setError('');try{await fn()}catch(e){setError(e.message)}setBusy(false)}
 return {busy,error,run}
}
function Answer({q,busy,onSubmit}){
 const [v,setV]=useState('')
 return <form onSubmit={e=>{e.preventDefault();onSubmit(v)}}>
  <fieldset disabled={busy}><legend>{q.prompt}</legend>
  {q.options?q.options.map(o=><label key={o}><input type="radio" name={q.id} required onChange={()=>setV(o)}/> {o}</label>)
   :<input aria-label="Your answer" required value={v} onChange={e=>setV(e.target.value)}/>}
  <button>Check answer</button></fieldset></form>
}
const Feedback=({r})=><div role="status" className={r.correct?'ok':'no'}><b>{r.correct?'✓ Correct':'✗ Incorrect. The answer is '+r.answer}</b><p>{r.explanation}</p></div>

function Practice({topic}){
 const [list,setList]=useState([]),[i,setI]=useState(0),[r,setR]=useState(),{busy,error,run}=useRun()
 const q=list[i%list.length]
 return <section><h2>Practice</h2><p>Practice never changes your mastery score.</p>
  {!q?<button disabled={busy} onClick={()=>run(async()=>{const d=must(await sb.from('questions').select('*').eq('topic_id',topic).eq('pool','practice'));if(!d.length)throw Error('No practice questions yet.');setList(d)})}>Start practice</button>
  :<>{<Answer key={i} q={q} busy={busy||!!r} onSubmit={v=>run(async()=>setR(await rpc('check_practice',{p_question:q.id,p_answer:v})))}/>}
   {r&&<><Feedback r={r}/><button onClick={()=>{setR();setI(i+1)}}>Next question</button></>}</>}
  {error&&<p role="alert">{error}</p>}</section>
}

function Assessment({topic}){
 const [mastery,setM]=useState(0),[state,setState]=useState(),[r,setR]=useState(),[n,setN]=useState(0),{busy,error,run}=useRun()
 useEffect(()=>{sb.from('user_topic_mastery').select('mastery_score').eq('topic_id',topic).maybeSingle().then(({data})=>setM(data?.mastery_score??0))},[topic])
 const s=state?.session,active=s?.status==='active'
 const load=()=>run(async()=>{const d=await rpc('start_assessment',{p_topic:topic});setState(d);setM(d.session.ending_mastery);setR();setN(n+1)})
 return <section><h2>Adaptive assessment</h2>
  <label>Mastery {mastery}%<progress max="100" value={mastery}/></label>
  {!s&&<button disabled={busy} onClick={load}>Start or resume assessment</button>}
  {s&&r&&<Feedback r={r}/>}
  {active&&!r&&state.question&&<Answer key={n} q={state.question} busy={busy} onSubmit={v=>run(async()=>{
    const d=await rpc('submit_answer',{p_session:s.id,p_question:state.question.id,p_answer:v});setState(d);setR(d.result);setM(d.result.mastery)})}/>}
  {active&&r&&<button onClick={()=>{setR();setN(n+1)}}>Next question</button>}
  {active&&<button className="quiet" disabled={busy} onClick={()=>run(async()=>{setState(await rpc('stop_assessment',{p_session:s.id}));setR()})}>Stop assessment</button>}
  {s&&!active&&<div><h3>{s.status==='completed'?'Topic mastered':'Assessment stopped'}</h3>
   <p>{s.correct_answers} of {s.questions_answered} correct ({s.questions_answered?Math.round(100*s.correct_answers/s.questions_answered):0}%). Mastery went from {s.starting_mastery}% to {s.ending_mastery}%.</p></div>}
  {error&&<p role="alert">{error} Your answer may not be confirmed. <button onClick={load}>Reload assessment</button></p>}
  <button className="quiet" disabled={busy} onClick={()=>confirm('Reset mastery for this topic to 0?')&&run(async()=>{await rpc('reset_mastery',{p_topic:topic});setM(0);setState();setR()})}>Reset mastery</button>
 </section>
}

function Account(){
 const [user,setU]=useState(),[email,setE]=useState(''),[pw,setP]=useState(''),[msg,setMsg]=useState(''),{busy,error,run}=useRun()
 useEffect(()=>{const {data}=sb.auth.onAuthStateChange((_,s)=>setU(s?.user));return()=>data.subscription.unsubscribe()},[])
 const guestUser=!user||user.is_anonymous,go=(p,text)=>run(async()=>{must(await p());setMsg(text)})
 return <section><h1>Account</h1><p>{guestUser?'You are a guest. Progress stays in this browser until you add an email.':user.email}</p>
  <label>Email<input type="email" value={email} onChange={e=>setE(e.target.value)}/></label>
  <label>Password<input type="password" value={pw} onChange={e=>setP(e.target.value)}/></label>
  {guestUser&&<><button disabled={busy} onClick={()=>go(async()=>{await guest();return sb.auth.updateUser({email},{emailRedirectTo:location.origin+location.pathname})},'Check your email to verify, then return and set a password.')}>Save my progress with this email</button>
  <button className="quiet" disabled={busy} onClick={()=>(!user||confirm('Signing in leaves this guest progress behind. Continue?'))&&go(()=>sb.auth.signInWithPassword({email,password:pw}),'Signed in.')}>Sign in</button></>}
  {user&&!user.is_anonymous&&<><button disabled={busy} onClick={()=>go(()=>sb.auth.updateUser({password:pw}),'Password saved.')}>Set password</button>
  <button className="quiet" onClick={()=>go(()=>sb.auth.signOut(),'Signed out.')}>Sign out</button></>}
  <p role="status">{error||msg}</p></section>
}

function App(){
 const [hash,setH]=useState(location.hash),[topics,setT]=useState(),[find,setF]=useState(''),{error,run}=useRun()
 useEffect(()=>{const f=()=>setH(location.hash);addEventListener('hashchange',f)
  run(async()=>setT(must(await sb.from('topics').select('*,categories(name,subjects(name))'))))
  return()=>{removeEventListener('hashchange',f)}},[])
 const t=topics?.find(x=>hash==='#/topic/'+x.slug)
 const shown=topics?.filter(x=>[x.name,x.categories.name,x.categories.subjects.name].join(' ').toLowerCase().includes(find.toLowerCase()))
 return <><nav><a href="#/"><img src={import.meta.env.BASE_URL+'logo.svg'} alt=""/>Learn at Home Education</a><a href="#/account">Account</a></nav><main>
  {hash==='#/account'?<Account/>:t?<article key={t.id}><a href="#/">All topics</a><h1>{t.name}</h1><p>{t.categories.subjects.name}, {t.categories.name}. {t.difficulty}.</p>
    <div className="lesson">{t.lesson}</div>{t.video_url&&<iframe title="Video explanation" src={t.video_url} allowFullScreen/>}
    <Practice topic={t.id}/><Assessment topic={t.id}/></article>
  :<><h1>Learning without limits.</h1><p>Explore subjects, develop new skills, and master concepts at your own pace.</p>
    <input type="search" aria-label="Search topics" placeholder="Search subjects and topics" value={find} onChange={e=>setF(e.target.value)}/>
    {error&&<p role="alert">Could not load topics: {error}</p>}{!topics&&!error&&<p>Loading topics…</p>}{shown?.length===0&&<p>No topics found.</p>}
    {shown?.map(x=><a className="card" key={x.id} href={'#/topic/'+x.slug}><b>{x.name}</b><br/>{x.categories.subjects.name}: {x.description}</a>)}</>}
 </main></>
}
createRoot(document.getElementById('root')).render(<App/>)

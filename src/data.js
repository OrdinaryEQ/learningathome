import { useEffect, useState } from 'react'

export const pref = {
  get(k, d) { try { return localStorage.getItem('lah-' + k) ?? d } catch { return d } },
  set(k, v) { try { localStorage.setItem('lah-' + k, v) } catch { /* storage unavailable */ } },
}

export function useLearner(sb, guest, key) {
  const [state, set] = useState({ loading: true, error: '', name: '', mastery: [], bookmarks: [], assessments: [], practice: [] })
  useEffect(() => {
    if (!sb) return
    let live = true
    async function load() {
      await guest()
      const r = await Promise.all([
        sb.from('profiles').select('display_name').maybeSingle(),
        sb.from('user_topic_mastery').select('topic_id,mastery_score,updated_at').order('updated_at', { ascending: false }),
        sb.from('bookmarks').select('topic_id').order('created_at', { ascending: false }),
        sb.from('assessment_sessions').select('id,topic_id,status,questions_answered,correct_answers,started_at').order('started_at', { ascending: false }),
        sb.from('practice_sessions').select('id,topic_id,attempted,correct,updated_at,completed_at').order('updated_at', { ascending: false }),
      ])
      const bad = r.find((x) => x.error)
      if (bad) throw bad.error
      const [p, mastery, bookmarks, assessments, practice] = r.map((x) => x.data)
      if (live) set({ loading: false, error: '', name: p?.display_name || '', mastery, bookmarks, assessments, practice })
    }
    load().catch((e) => live && set((s) => ({ ...s, loading: false, error: e.message })))
    return () => { live = false }
  }, [key])
  return state
}

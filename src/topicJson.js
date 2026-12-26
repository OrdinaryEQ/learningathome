// Structural checks before saving a draft. Publishing rules are enforced in the database.
const text = (v) => typeof v === 'string'
const list = (v) => Array.isArray(v)
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const numericAnswer = /^-?(\d+(\.\d+)?|\.\d+)(\|-?(\d+(\.\d+)?|\.\d+))*$/

export function prepareTopic(input, newId = () => globalThis.crypto.randomUUID()) {
  const errors = []
  if (!input || typeof input !== 'object' || list(input)) return { errors: ['Not a topic object'] }

  for (const k of ['name', 'description', 'difficulty', 'subject', 'category', 'unit', 'lesson']) {
    if (!text(input[k])) errors.push(`"${k}" must be text`)
  }
  for (const k of ['objectives', 'prerequisites']) {
    if (!list(input[k]) || !input[k].every(text)) errors.push(`"${k}" must be a list of text`)
  }
  if (!list(input.grades) || !input.grades.every((g) => Number.isInteger(g) && g >= 0 && g <= 12)) {
    errors.push('"grades" must be whole numbers from 0 to 12')
  }
  if (!list(input.questions)) errors.push('"questions" must be a list')
  if (errors.length) return { errors }

  const seen = new Set()
  const questions = input.questions.map((q, i) => {
    const bad = (message) => errors.push(`Question ${i + 1}: ${message}`)
    if (!q || typeof q !== 'object' || list(q)) {
      bad('must be an object')
      return q
    }
    if (!['prompt', 'answer', 'explanation'].every((k) => text(q[k])) || !list(q.options) || !q.options.every(text)) {
      bad('needs text prompt, answer, explanation, and a list of text options')
      return q
    }
    if (!['practice', 'assessment'].includes(q.pool)) bad('pool must be practice or assessment')
    if (!['choice', 'number', 'text'].includes(q.kind)) bad('kind must be choice, number or text')
    if (![1, 2, 3].includes(q.difficulty)) bad('difficulty must be 1, 2 or 3')

    let id = q.id
    if (id === undefined || id === null || id === '') {
      try { id = newId() } catch { id = null }
    }
    if (!text(id) || !uuid.test(id)) {
      bad('id must be a valid UUID (or omitted so one can be generated)')
      id = `invalid-question-${i + 1}`
    } else {
      id = id.toLowerCase()
      if (seen.has(id)) bad('duplicate id')
      seen.add(id)
    }

    const options = q.options.map((option) => option.trim()).filter(Boolean)
    const answer = q.answer.trim()
    if (q.kind === 'choice') {
      if (options.length < 2) bad('choice questions need at least two non-empty options')
      if (options.some((option) => option.includes('|'))) bad('choices cannot contain "|"')
      if (!options.includes(answer)) bad('correct answer must exactly match one of the choices')
    }
    if (q.kind === 'number' && !numericAnswer.test(answer)) bad('numeric answer must contain a valid number (or pipe-separated accepted numbers)')

    return { ...q, id, prompt: q.prompt.trim(), options, answer, explanation: q.explanation.trim() }
  })

  const clean = (items) => items.map((value) => value.trim()).filter(Boolean)
  return {
    errors,
    data: {
      ...input,
      name: text(input.name) ? input.name.trim() : input.name,
      description: text(input.description) ? input.description.trim() : input.description,
      objectives: clean(input.objectives),
      prerequisites: clean(input.prerequisites),
      questions,
    },
  }
}

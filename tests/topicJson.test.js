import test from 'node:test'
import assert from 'node:assert/strict'
import { prepareTopic } from '../src/topicJson.js'

const q = {
  id: '7d444840-9dc0-11d1-b245-5ffdce74fad2',
  pool: 'practice', kind: 'choice', difficulty: 1,
  prompt: ' p ', options: [' a ', 'b', ''], answer: 'a ', explanation: ' e ',
}
const topic = {
  name: 'n', description: 'd', difficulty: 'Introductory', subject: 'English',
  category: 'c', unit: 'u', lesson: 'l', grades: [0], objectives: ['o', ' '],
  prerequisites: [], questions: [q],
}
let n = 0
const run = (value) => prepareTopic(value, () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`)

test('trims content and fills missing UUIDs', () => {
  const { errors, data } = run({ ...topic, questions: [{ ...q, id: undefined }] })
  assert.deepEqual(errors, [])
  assert.deepEqual(data.objectives, ['o'])
  assert.deepEqual(data.questions[0].options, ['a', 'b'])
  assert.equal(data.questions[0].answer, 'a')
  assert.equal(data.questions[0].prompt, 'p')
  assert.match(data.questions[0].id, /^[0-9a-f-]{36}$/i)
})

test('rejects duplicate UUIDs case-insensitively', () => {
  const result = run({ ...topic, questions: [q, { ...q, id: q.id.toUpperCase() }] })
  assert.ok(result.errors.some((error) => /duplicate id/i.test(error)))
})

test('rejects malformed question IDs without throwing', () => {
  for (const id of [42, {}, 'not-a-uuid']) {
    const result = run({ ...topic, questions: [{ ...q, id }] })
    assert.ok(result.errors.some((error) => /valid UUID/i.test(error)))
  }
})

test('rejects an invalid ID generator result without throwing', () => {
  const result = prepareTopic({ ...topic, questions: [{ ...q, id: undefined }] }, () => 'bad-id')
  assert.ok(result.errors.some((error) => /valid UUID/i.test(error)))
})

test('rejects malformed question objects and options', () => {
  assert.ok(run({ ...topic, questions: [null] }).errors.length)
  assert.ok(run({ ...topic, questions: ['not an object'] }).errors.length)
  assert.ok(run({ ...topic, questions: [{ ...q, options: ['a', 2] }] }).errors.length)
})

test('validates choice answers and numeric answers', () => {
  assert.ok(run({ ...topic, questions: [{ ...q, answer: 'not an option' }] }).errors.some((e) => /match one of the choices/.test(e)))
  assert.ok(run({ ...topic, questions: [{ ...q, kind: 'number', options: [], answer: 'four' }] }).errors.some((e) => /valid number/.test(e)))
  assert.deepEqual(run({ ...topic, questions: [{ ...q, kind: 'number', options: [], answer: '4|4.5' }] }).errors, [])
})

test('rejects malformed topic data', () => {
  assert.ok(run(null).errors.length)
  assert.ok(run({ ...topic, grades: [13] }).errors.length)
  assert.ok(run({ ...topic, questions: [{ ...q, pool: 'quiz' }] }).errors.length)
})

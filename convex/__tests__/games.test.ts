// @vitest-environment edge-runtime
import { convexTest } from 'convex-test'
import { expect, it } from 'vitest'
import { api } from '../_generated/api'
import schema from '../schema'

const modules = import.meta.glob(['../**/*.{ts,js}', '!../**/*.test.ts'])

it('creates an empty game that can be found by its code', async () => {
  const t = convexTest(schema, modules)

  const code = await t.mutation(api.games.create, {})

  expect(code).toMatch(/^[2-9A-HJKMNP-Z]{6}$/)
  await expect(t.query(api.games.get, { code })).resolves.toEqual({ code, questions: [] })
})

it('returns the questions of a game in the order they were added', async () => {
  const t = convexTest(schema, modules)
  const code = await t.mutation(api.games.create, {})

  await t.mutation(api.games.addQuestion, { code, question: 'Capital of Norway?', answer: 'Oslo' })
  await t.mutation(api.games.addQuestion, { code, question: 'Two plus two?', answer: 'Four' })

  const game = await t.query(api.games.get, { code })
  expect(game?.questions).toMatchObject([
    { question: 'Capital of Norway?', answer: 'Oslo' },
    { question: 'Two plus two?', answer: 'Four' },
  ])
})

it('keeps the questions of different games apart', async () => {
  const t = convexTest(schema, modules)
  const code = await t.mutation(api.games.create, {})
  const otherCode = await t.mutation(api.games.create, {})

  await t.mutation(api.games.addQuestion, { code, question: 'Capital of Norway?', answer: 'Oslo' })

  const otherGame = await t.query(api.games.get, { code: otherCode })
  expect(otherGame?.questions).toEqual([])
})

it('finds and changes nothing when the code is unknown', async () => {
  const t = convexTest(schema, modules)

  const questionId = await t.mutation(api.games.addQuestion, {
    code: 'NOGAME',
    question: 'Capital of Norway?',
    answer: 'Oslo',
  })

  expect(questionId).toBeNull()
  await expect(t.query(api.games.get, { code: 'NOGAME' })).resolves.toBeNull()
})

import { expect, it } from 'vitest'
import { gameCodeSchema, newQuestionSchema } from '../game'

it('accepts a game code typed in lowercase with surrounding spaces', () => {
  expect(gameCodeSchema.parse(' abc234 ')).toBe('ABC234')
})

it('rejects a game code of the wrong length', () => {
  expect(gameCodeSchema.safeParse('ABC').success).toBe(false)
})

it('trims a new question and its answer', () => {
  expect(newQuestionSchema.parse({ question: ' Capital of Norway? ', answer: ' Oslo ' })).toEqual({
    question: 'Capital of Norway?',
    answer: 'Oslo',
  })
})

it.each([
  { question: '   ', answer: 'Oslo' },
  { question: 'Capital of Norway?', answer: '   ' },
])('rejects a blank question or answer', (newQuestion) => {
  expect(newQuestionSchema.safeParse(newQuestion).success).toBe(false)
})

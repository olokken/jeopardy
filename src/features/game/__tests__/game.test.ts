import { expect, it } from 'vitest'
import { gameCodeSchema } from '../game'

it('accepts a game code typed in lowercase with surrounding spaces', () => {
  expect(gameCodeSchema.parse(' abc234 ')).toBe('ABC234')
})

it('rejects a game code of the wrong length', () => {
  expect(gameCodeSchema.safeParse('ABC').success).toBe(false)
})

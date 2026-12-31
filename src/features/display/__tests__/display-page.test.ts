// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { renderPath } from '@/features/game/__tests__/render-path'
import { getGame } from '@/features/game/game.functions'

vi.mock('@/env/server', () => ({
  env: { VITE_CONVEX_URL: 'http://127.0.0.1:3210', SERVER_KEY: 'test' },
}))
vi.mock('@/features/game/game.functions')
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
it('follows the game from an empty board through a reveal and rankings without controls', async () => {
  let push: (value: unknown) => void = () => {}
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal(
    'EventSource',
    class extends EventTarget {
      onmessage?: (message: MessageEvent<string>) => void
      constructor() {
        super()
        push = (value) =>
          act(() => {
            this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(value) }))
          })
      }
      close() {}
    },
  )
  const empty = {
    code: 'ABC234',
    rowCount: 1,
    categories: [],
    teams: [{ id: 'r', name: 'Red', score: 200 }],
  }
  vi.mocked(getGame).mockResolvedValue(empty)
  await renderPath('/games/ABC234/display')
  expect(screen.getByText('Waiting for questions…')).toBeTruthy()
  const game = {
    ...empty,
    categories: [
      {
        id: 'c',
        name: 'Cities',
        questions: [{ question: 'Capital?', answer: 'Oslo', isUsed: false }],
      },
    ],
  }
  push(game)
  expect(screen.getByText('Cities')).toBeTruthy()
  expect(screen.getByText('200')).toBeTruthy()
  expect(screen.queryByRole('textbox')).toBeNull()
  expect(screen.getAllByRole('button')).toHaveLength(1)
  const instruction = 'Choose the lowest available question in each category.'
  expect(screen.queryByText(instruction)).toBeNull()
  push({
    ...game,
    requiresAscendingOrder: true,
    rowCount: 2,
    categories: game.categories.map((category) => ({
      ...category,
      questions: [...category.questions, { question: 'City?', answer: 'Paris', isUsed: false }],
    })),
  })
  expect(screen.getByText(instruction)).toBeTruthy()
  expect(screen.getByText(', locked')).toBeTruthy()
  const play = { type: 'question', id: 'first', categoryId: 'c', row: 0, revealed: false }
  push({ ...game, play })
  expect(screen.getByText('Capital?')).toBeTruthy()
  expect(document.body.textContent).not.toMatch(/ABC234|Oslo|Show answer/)
  push({ ...game, play: { ...play, revealed: true } })
  expect(screen.getByText('Oslo')).toBeTruthy()
  push({ ...game, play: { type: 'ranking' } })
  expect(screen.getByText('Final scores')).toBeTruthy()
  expect(screen.queryByText('Back to board')).toBeNull()
})

import { RouterProvider, createMemoryHistory } from '@tanstack/react-router'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { getGame } from '@/features/game/game.functions'
import { getRouter } from '@/router'

vi.mock('@/features/game/game.functions', () => ({
  addQuestion: vi.fn(),
  createGame: vi.fn(),
  getGame: vi.fn(),
}))

async function renderGame(code: string) {
  const router = getRouter()
  router.update({ history: createMemoryHistory({ initialEntries: [`/games/${code}`] }) })
  await router.load()
  return renderToString(createElement(RouterProvider, { router }))
}

it('shows the code, questions, and answers of a game', async () => {
  vi.mocked(getGame).mockResolvedValue({
    code: 'ABC234',
    questions: [{ id: '1', question: 'Capital of Norway?', answer: 'Oslo' }],
  })

  const html = await renderGame('ABC234')

  expect(html).toContain('ABC234')
  expect(html).toContain('Capital of Norway?')
  expect(html).toContain('Oslo')
})

it('says so when no game has the code', async () => {
  vi.mocked(getGame).mockResolvedValue(null)

  await expect(renderGame('NOGAME')).resolves.toContain('Game not found')
})

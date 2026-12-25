// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Game } from '../game'
import {
  deleteCategory,
  deleteRow,
  getGame,
  renameTeam,
  resetGame,
  saveQuestion,
} from '../game.functions'
import { renderPath } from './render-path'

vi.mock('@/env/server', () => ({
  env: { VITE_CONVEX_URL: 'http://127.0.0.1:3210', SERVER_KEY: 'test-server-key' },
}))
vi.mock('@/features/game/game.functions')

const game: Game = {
  code: 'ABC234',
  rowCount: 2,
  categories: [
    {
      id: 'geography',
      name: 'Geography',
      questions: [{ question: 'Capital of Norway?', answer: 'Oslo', isUsed: false }, null],
    },
    { id: 'music', name: 'Music', questions: [null, null] },
  ],
  teams: [
    { id: 'red', name: 'Red', score: 0 },
    { id: 'blue', name: 'Blue', score: 0 },
  ],
}

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
  vi.mocked(getGame).mockResolvedValue(game)
})

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

it('shows the code, categories, teams, and every question with its answer', async () => {
  await renderPath('/games/ABC234')

  expect(screen.getByRole('heading', { name: 'ABC234' })).toBeTruthy()
  expect(screen.getByDisplayValue('Geography')).toBeTruthy()
  expect(screen.getByDisplayValue('Blue')).toBeTruthy()
  expect(screen.getByText('Capital of Norway?')).toBeTruthy()
  expect(screen.getByText('Oslo')).toBeTruthy()
  expect(screen.getByText('1 of 4 questions written')).toBeTruthy()
})

it('says so when no game has the code', async () => {
  vi.mocked(getGame).mockResolvedValue(null)

  await renderPath('/games/NOGAME')

  expect(screen.getByText('Game not found')).toBeTruthy()
})

it('writes a question into an empty cell', async () => {
  const user = userEvent.setup()
  await renderPath('/games/ABC234')

  await user.click(screen.getByRole('button', { name: 'Music for 200, empty' }))
  await user.type(screen.getByLabelText('Question'), 'Who wrote Peer Gynt’s music?')
  await user.type(screen.getByLabelText('Answer'), 'Grieg')
  await user.click(screen.getByRole('button', { name: 'Save' }))

  expect(saveQuestion).toHaveBeenCalledWith({
    data: {
      code: 'ABC234',
      categoryId: 'music',
      row: 1,
      question: 'Who wrote Peer Gynt’s music?',
      answer: 'Grieg',
    },
  })
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('keeps the dialog open with the text when saving fails', async () => {
  const user = userEvent.setup()
  vi.mocked(saveQuestion).mockRejectedValue(new Error('offline'))
  await renderPath('/games/ABC234')

  await user.click(screen.getByRole('button', { name: 'Geography for 100' }))
  await user.type(screen.getByLabelText('Answer'), '!')
  await user.click(screen.getByRole('button', { name: 'Save' }))

  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByRole('alert').textContent).toContain('Could not save')
  expect(within(dialog).getByDisplayValue('Oslo!')).toBeTruthy()
})

it('asks before deleting a row or category only when it has questions', async () => {
  const user = userEvent.setup()
  await renderPath('/games/ABC234')

  await user.click(screen.getByRole('button', { name: 'Delete row 200' }))
  expect(deleteRow).toHaveBeenCalledWith({ data: { code: 'ABC234', row: 1 } })

  await user.click(screen.getByRole('button', { name: 'Delete category Geography' }))
  expect(deleteCategory).not.toHaveBeenCalled()
  await user.click(
    within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete category' }),
  )
  expect(deleteCategory).toHaveBeenCalledWith({
    data: { code: 'ABC234', categoryId: 'geography' },
  })
})

it('saves a new team name and ignores a blank one', async () => {
  const user = userEvent.setup()
  await renderPath('/games/ABC234')
  const name = screen.getByDisplayValue('Red')

  await user.clear(name)
  await user.tab()
  expect(renameTeam).not.toHaveBeenCalled()
  expect(screen.getByDisplayValue('Red')).toBeTruthy()

  await user.clear(name)
  await user.type(name, 'Green{Enter}')
  expect(renameTeam).toHaveBeenCalledWith({
    data: { code: 'ABC234', teamId: 'red', name: 'Green' },
  })
})

it('resets the game only after confirmation', async () => {
  const user = userEvent.setup()
  await renderPath('/games/ABC234')

  await user.click(screen.getByRole('button', { name: 'Reset game' }))
  expect(resetGame).not.toHaveBeenCalled()
  await user.click(
    within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Reset game' }),
  )

  expect(resetGame).toHaveBeenCalledWith({ data: { code: 'ABC234' } })
})

it('offers to play only when there is a question', async () => {
  await renderPath('/games/ABC234')
  expect(screen.getByRole('link', { name: 'Play' }).getAttribute('href')).toBe('/games/ABC234/play')
  cleanup()

  const emptyCategory = { id: 'music', name: 'Music', questions: [null, null] }
  vi.mocked(getGame).mockResolvedValue({ ...game, categories: [emptyCategory] })
  await renderPath('/games/ABC234')
  expect(screen.queryByRole('link', { name: 'Play' })).toBeNull()
})

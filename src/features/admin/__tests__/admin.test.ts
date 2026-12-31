// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { renderPath } from '@/features/game/__tests__/render-path'
import { loadAdmin, deleteGames, duplicateGame, inspectGame } from '../admin.functions'

vi.mock('../admin.functions', () => ({
  loadAdmin: vi.fn(),
  deleteGames: vi.fn(),
  duplicateGame: vi.fn(),
  inspectGame: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))
vi.mock('@/env/server', () => ({
  env: { VITE_CONVEX_URL: 'http://localhost:3210', SERVER_KEY: 'test' },
}))
const games = Array.from({ length: 21 }, (_, index) => ({
  code: 'ABC' + (321 - index),
  createdAt: Date.UTC(2020, 11, 25, 12) - index * 1000,
  teams: ['Blue'],
  categories: [index === 20 ? 'History' : 'Science'],
  capacity: 25,
  filled: index === 20 ? 1 : 0,
  used: index === 20 ? 1 : 0,
}))
beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
  vi.mocked(loadAdmin).mockResolvedValue(games)
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

it('shows only the password prompt without a session', async () => {
  vi.mocked(loadAdmin).mockResolvedValue(null)
  await renderPath('/admin')
  expect(screen.getByLabelText('Password')).toBeDefined()
  expect(screen.queryByText('ABC321')).toBeNull()
})
it('searches beyond the first 20 games and keeps global counts when filtering', async () => {
  const user = userEvent.setup()
  await renderPath('/admin')
  expect(screen.getByText('ABC321')).toBeDefined()
  expect(screen.queryByText('ABC301')).toBeNull()
  await user.click(screen.getByText('Next'))
  expect(screen.getByText('ABC301')).toBeDefined()
  await user.click(screen.getByText('Previous'))
  await user.type(screen.getByRole('searchbox'), 'history')
  expect(screen.getByText('ABC301')).toBeDefined()
  expect(screen.getByText('21')).toBeDefined()
  await user.selectOptions(screen.getByLabelText('Board status'), 'Empty')
  expect(screen.getByText('No games found')).toBeDefined()
})

it('expands a game to reveal answers, scores and links', async () => {
  vi.mocked(inspectGame).mockResolvedValue({
    code: 'ABC321',
    rowCount: 1,
    teams: [{ id: '1', name: 'Blue', score: 200 }],
    categories: [
      {
        id: '2',
        name: 'Geography',
        questions: [{ question: 'Capital of Norway?', answer: 'Oslo', isUsed: true }],
      },
    ],
  })
  await renderPath('/admin')
  await userEvent.click(screen.getByText('ABC321'))
  expect(await screen.findByText('Oslo')).toBeDefined()
  expect(screen.getByText('Blue · 200')).toBeDefined()
  expect(screen.getByRole('link', { name: 'Play' }).getAttribute('href')).toBe('/games/ABC321/play')
})

it('confirms duplication, allows retry and shows the new code first in Admin', async () => {
  const user = userEvent.setup()
  vi.mocked(inspectGame).mockResolvedValue({
    code: 'ABC301',
    rowCount: 1,
    teams: [],
    categories: [],
  })
  vi.mocked(duplicateGame)
    .mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce({
      code: 'NEW234',
      createdAt: Date.UTC(2020, 11, 26),
      teams: ['Team 1', 'Team 2'],
      categories: ['History'],
      capacity: 25,
      filled: 1,
      used: 0,
    })
  await renderPath('/admin')
  await user.type(screen.getByRole('searchbox'), 'ABC301')
  await user.selectOptions(screen.getByLabelText('Board status'), 'Partially filled')
  await user.selectOptions(screen.getByLabelText('Sort by creation date'), 'Oldest first')
  await user.click(screen.getByText('ABC301'))
  await user.click(await screen.findByText('Duplicate'))
  expect(screen.getByText('Duplicate game ABC301?')).toBeDefined()
  await user.click(screen.getByText('Cancel'))
  expect(duplicateGame).not.toHaveBeenCalled()
  await user.click(screen.getByText('Duplicate'))
  await user.click(screen.getByText('Duplicate game'))
  expect(await screen.findByRole('alert')).toBeDefined()
  await user.click(screen.getByText('Duplicate game'))
  expect(duplicateGame).toHaveBeenCalledWith({ data: 'ABC301' })
  expect(await screen.findByText('NEW234')).toBeDefined()
  expect(screen.getAllByRole('row')[1]?.textContent).toContain('NEW234')
  expect(screen.getByText('Page 1 of 2 · 22 games')).toBeDefined()
  expect(screen.queryByRole('alertdialog')).toBeNull()
  const search = screen.getByRole('searchbox')
  await user.type(search, 'new')
  expect(document.activeElement).toBe(search)
  expect(screen.getByDisplayValue('new')).toBeDefined()
})

it('clears selection on navigation and only deletes confirmed games on the current page', async () => {
  const user = userEvent.setup()
  vi.mocked(deleteGames).mockResolvedValue(null)
  await renderPath('/admin')
  await user.click(screen.getByLabelText('Select page'))
  expect(screen.getByText('Delete selected (20)')).toBeDefined()
  await user.type(screen.getByRole('searchbox'), 'blue')
  expect(screen.queryByText(/Delete selected/)).toBeNull()
  await user.click(screen.getByLabelText('Select ABC321'))
  await user.selectOptions(screen.getByLabelText('Board status'), 'Empty')
  expect(screen.queryByText(/Delete selected/)).toBeNull()
  await user.selectOptions(screen.getByLabelText('Board status'), 'All boards')
  await user.click(screen.getByLabelText('Select page'))
  await user.click(screen.getByText('Next'))
  expect(screen.queryByText(/Delete selected/)).toBeNull()
  await user.click(screen.getByLabelText('Delete ABC301'))
  await user.click(screen.getByText('Cancel'))
  expect(deleteGames).not.toHaveBeenCalled()
  await user.click(screen.getByLabelText('Select page'))
  await user.click(screen.getByText('Delete selected (1)'))
  await user.click(within(screen.getByRole('alertdialog')).getByText('Delete'))
  expect(deleteGames).toHaveBeenCalledWith({
    data: [{ code: 'ABC301', createdAt: Date.UTC(2020, 11, 25, 12) - 20000 }],
  })
  expect(screen.queryByText('ABC301')).toBeNull()
  expect(screen.getByText('ABC321')).toBeDefined()
})

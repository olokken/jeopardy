// @vitest-environment jsdom
import { Resvg } from '@resvg/resvg-js'
import jsQR from 'jsqr'
import { cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createDeferred } from '@/features/game/__tests__/create-deferred'
import { renderPath } from '@/features/game/__tests__/render-path'
import type { Game } from '@/features/game/game'
import { changeScore, getGame, setQuestionUsed, setScore } from '@/features/game/game.functions'

vi.mock('@/env/server', () => ({
  env: { VITE_CONVEX_URL: 'http://127.0.0.1:3210', SERVER_KEY: 'test-server-key' },
}))
vi.mock('@/features/game/game.functions')

const game: Game = {
  code: 'ABC234',
  rowCount: 3,
  categories: [
    {
      id: 'geography',
      name: 'Geography',
      questions: [
        { question: 'Capital of Sweden?', answer: 'Stockholm', isUsed: true },
        null,
        { question: 'Capital of Norway?', answer: 'Oslo', isUsed: false },
      ],
    },
  ],
  teams: [
    { id: 'red', name: 'Red', score: 100 },
    { id: 'blue', name: 'Blue', score: 400 },
    { id: 'green', name: 'Green', score: 400 },
  ],
}

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
  vi.mocked(getGame).mockResolvedValue(game)
})

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
  vi.unstubAllGlobals()
})

async function openNorway() {
  const user = userEvent.setup()
  await renderPath('/games/ABC234/play')
  await user.click(screen.getByRole('button', { name: 'Geography for 300' }))
  return user
}

it('shows the board and scores without the code, questions, or answers', async () => {
  await renderPath('/games/ABC234/play')

  expect(screen.getByText('Geography')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Geography for 100, used' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: /200/ })).toBeNull()
  expect(screen.getByLabelText<HTMLInputElement>('Score for Red').value).toBe('100')
  expect(document.body.textContent).not.toMatch(/ABC234|Capital|Oslo|Stockholm/)
})

it('shows the answer only when the host asks for it', async () => {
  const user = await openNorway()
  expect(screen.getByText('Capital of Norway?')).toBeTruthy()
  expect(document.body.textContent).not.toMatch(/Oslo|ABC234/)

  await user.click(screen.getByRole('button', { name: 'Show answer' }))

  expect(screen.getByText('Oslo')).toBeTruthy()
})

it('marks a question as used when it is done', async () => {
  const user = await openNorway()

  await user.click(screen.getByRole('button', { name: 'Done' }))

  expect(setQuestionUsed).toHaveBeenCalledWith({
    data: { code: 'ABC234', categoryId: 'geography', row: 2, isUsed: true },
  })
  expect(screen.getByRole('button', { name: 'Geography for 300' })).toBeTruthy()
})

it('goes back to the board without using the question', async () => {
  const user = await openNorway()

  await user.click(screen.getByRole('button', { name: 'Back to board' }))

  expect(setQuestionUsed).not.toHaveBeenCalled()
  expect(screen.getByRole('button', { name: 'Geography for 300' })).toBeTruthy()
})

it('reopens a used question and marks it as unused', async () => {
  const user = userEvent.setup()
  await renderPath('/games/ABC234/play')

  await user.click(screen.getByRole('button', { name: 'Geography for 100, used' }))
  expect(screen.queryByRole('button', { name: 'Done' })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Mark as unused' }))

  expect(setQuestionUsed).toHaveBeenCalledWith({
    data: { code: 'ABC234', categoryId: 'geography', row: 0, isUsed: false },
  })
})

it('gives and takes the value of the open question', async () => {
  const user = await openNorway()

  await user.click(screen.getByRole('button', { name: 'Give Blue 300' }))
  await user.click(screen.getByRole('button', { name: 'Take 300 from Red' }))

  expect(changeScore).toHaveBeenCalledWith({
    data: { code: 'ABC234', teamId: 'blue', amount: 300 },
  })
  expect(changeScore).toHaveBeenCalledWith({
    data: { code: 'ABC234', teamId: 'red', amount: -300 },
  })
})

it('saves a typed score and ignores text that is not a whole number', async () => {
  const user = userEvent.setup()
  await renderPath('/games/ABC234/play')
  const score = screen.getByLabelText<HTMLInputElement>('Score for Red')

  await user.clear(score)
  await user.type(score, 'ten{Enter}')
  expect(setScore).not.toHaveBeenCalled()
  expect(score.value).toBe('100')

  await user.clear(score)
  await user.type(score, '-250{Enter}')
  expect(setScore).toHaveBeenCalledWith({ data: { code: 'ABC234', teamId: 'red', score: -250 } })
})

it('ranks the teams when the host ends the game, with ties sharing a place', async () => {
  const user = userEvent.setup()
  await renderPath('/games/ABC234/play')

  await user.click(screen.getByRole('button', { name: 'End game' }))

  const places = screen.getAllByRole('listitem').map(({ textContent }) => textContent)
  expect(places).toEqual(['1Blue400', '1Green400', '3Red100'])
  await user.click(screen.getByRole('button', { name: 'Back to board' }))
  expect(screen.getByRole('button', { name: 'Geography for 300' })).toBeTruthy()
})

it('says so when there is nothing to play yet', async () => {
  const emptyCategory = { id: 'music', name: 'Music', questions: [null, null, null] }
  vi.mocked(getGame).mockResolvedValue({ ...game, categories: [emptyCategory] })

  await renderPath('/games/ABC234/play')

  expect(screen.getByText('This board has no questions yet')).toBeTruthy()
})

it('stays on the question until it is marked, then shows it as used', async () => {
  const saving = createDeferred<null>()
  const reloading = createDeferred<Game>()
  vi.mocked(setQuestionUsed).mockReturnValue(saving.promise)
  const user = await openNorway()
  vi.mocked(getGame).mockReturnValue(reloading.promise)

  await user.click(screen.getByRole('button', { name: 'Done' }))
  await user.click(screen.getByRole('button', { name: 'Back to board' }))
  saving.resolve(null)
  expect(await screen.findByText('Capital of Norway?')).toBeTruthy()

  const usedCategories = game.categories.map((category) => ({
    ...category,
    questions: category.questions.map((question) => question && { ...question, isUsed: true }),
  }))
  reloading.resolve({ ...game, categories: usedCategories })
  expect(await screen.findByRole('button', { name: 'Geography for 300, used' })).toBeTruthy()
})

it('stays on the question and says so when marking it fails', async () => {
  vi.mocked(setQuestionUsed).mockRejectedValue(new Error('offline'))
  const user = await openNorway()

  await user.click(screen.getByRole('button', { name: 'Done' }))

  expect(screen.getByRole('alert').textContent).toContain('Could not save')
  expect(screen.getByText('Capital of Norway?')).toBeTruthy()
})

it('shows the saved score again when a typed score cannot be saved', async () => {
  const user = userEvent.setup()
  vi.mocked(setScore).mockRejectedValue(new Error('offline'))
  await renderPath('/games/ABC234/play')
  const score = screen.getByLabelText<HTMLInputElement>('Score for Red')

  await user.clear(score)
  await user.type(score, '900{Enter}')

  expect(screen.getByRole('alert').textContent).toContain('Could not save')
  expect(score.value).toBe('100')
})

it('does not interrupt typing a score when another change is saved', async () => {
  const saving = createDeferred<null>()
  vi.mocked(changeScore).mockReturnValue(saving.promise)
  const user = await openNorway()
  await user.click(screen.getByRole('button', { name: 'Give Red 300' }))
  await user.clear(screen.getByLabelText('Score for Red'))
  await user.type(screen.getByLabelText('Score for Red'), '75')

  const teams = game.teams.map((team) => ({ ...team, score: team.score + 300 }))
  vi.mocked(getGame).mockResolvedValue({ ...game, teams })
  saving.resolve(null)
  await waitFor(() =>
    expect(screen.getByLabelText<HTMLInputElement>('Score for Blue').value).toBe('700'),
  )

  expect(screen.getByLabelText<HTMLInputElement>('Score for Red').value).toBe('75')
})

it('returns from the final scores to the board, even if a question was open', async () => {
  const user = await openNorway()

  await user.click(screen.getByRole('button', { name: 'End game' }))
  await user.click(screen.getByRole('button', { name: 'Back to board' }))

  expect(screen.getByRole('button', { name: 'Geography for 300' })).toBeTruthy()
})

async function openSong() {
  const song = { trackId: '0123456789abcdefghijkl', start: '00:45', end: '01:05' }
  vi.mocked(getGame).mockResolvedValue({
    ...game,
    categories: [
      {
        id: 'music',
        name: 'Music',
        questions: [
          { question: 'Who sings this?', answer: 'ABBA', isUsed: false, song },
          null,
          null,
        ],
      },
    ],
  })
  const user = userEvent.setup()
  await renderPath('/games/ABC234/play')
  await user.click(screen.getByRole('button', { name: 'Music for 100' }))
  expect(document.body.textContent).not.toMatch(/ABC234|ABBA/)
  const qr = screen.getByRole('img', { name: 'Song QR code' })
  const image = new Resvg(new XMLSerializer().serializeToString(qr), {
    font: { loadSystemFonts: false },
  }).render()
  return jsQR(new Uint8ClampedArray(image.pixels), image.width, image.height)?.data
}

it.each(['localhost', 'board.localhost', '127.0.0.1', '[::1]'])(
  'scans directly to Spotify on %s with the range on the board',
  async (host) => {
    vi.stubGlobal('location', new URL(`http://${host}:3000/games/ABC234/play`))
    expect(await openSong()).toBe('https://open.spotify.com/track/0123456789abcdefghijkl')
    expect(screen.getByText(/00:45.*01:05/)).toBeTruthy()
  },
)

it('encodes the phone page with the shared network address and only the track and range', async () => {
  vi.stubGlobal('location', new URL('http://192.168.1.42:3000/games/ABC234/play'))
  const scanned = await openSong()
  if (!scanned) throw new Error('Could not decode the QR code')
  expect(decodeURIComponent(scanned)).toBe(
    'http://192.168.1.42:3000/song/0123456789abcdefghijkl/00:45/01:05',
  )
  cleanup()
  await renderPath(new URL(scanned).pathname)
  expect(screen.getByText('00:45')).toBeTruthy()
  expect(screen.getByText('01:05')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Open in Spotify' }).getAttribute('href')).toBe(
    'https://open.spotify.com/track/0123456789abcdefghijkl',
  )
})

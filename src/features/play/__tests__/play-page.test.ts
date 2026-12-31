// @vitest-environment jsdom
import { Resvg } from '@resvg/resvg-js'
import jsQR from 'jsqr'
import { fireEvent, cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createDeferred } from '@/features/game/__tests__/create-deferred'
import { renderPath } from '@/features/game/__tests__/render-path'
import type { Game } from '@/features/game/game'
import {
  playGame,
  changeScore,
  getGame,
  getQuestionImage,
  setQuestionUsed,
  setScore,
} from '@/features/game/game.functions'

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

let current: Game
function mockGame(value: Game) {
  current = value
  vi.mocked(getGame).mockImplementation(async () => current)
}

beforeEach(() => {
  vi.mocked(playGame).mockImplementation(async ({ data: { action } }) => {
    const next = { ...current }
    if (action.type === 'open') next.play = { ...action, type: 'question', revealed: false }
    if (action.type === 'reveal' && next.play?.type === 'question')
      next.play = { ...next.play, revealed: true }
    if (action.type === 'end') next.play = { type: 'ranking' }
    if (action.type === 'close' || action.type === 'resume') delete next.play
    current = next
    return null
  })
  vi.mocked(setQuestionUsed).mockImplementation(async () => {
    current = { ...current }
    delete current.play
    return null
  })
  vi.spyOn(crypto, 'randomUUID').mockReturnValue('00000000-0000-4000-8000-000000000000')
  vi.stubGlobal('scrollTo', vi.fn())
  mockGame(game)
})

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('locks higher values independently and allows review of used questions', async () => {
  const question = { question: 'Capital?', answer: 'Oslo', isUsed: false }
  mockGame({
    ...game,
    requiresAscendingOrder: true,
    categories: [
      ...game.categories,
      { id: 'cities', name: 'Cities', questions: [null, question, question] },
    ],
  })
  await renderPath('/games/ABC234/play')
  expect(screen.getByText('Choose the lowest available question in each category.')).toBeTruthy()
  const button = (name: string) => screen.getByRole('button', { name })
  expect(button('Cities for 300, locked').hasAttribute('disabled')).toBe(true)
  for (const name of ['Cities for 200', 'Geography for 100, used', 'Geography for 300']) {
    expect(button(name).hasAttribute('disabled')).toBe(false)
  }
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

it('replaces the question with the answer only when the host asks for it', async () => {
  const user = await openNorway()
  expect(screen.getByText('Capital of Norway?')).toBeTruthy()
  expect(document.body.textContent).not.toMatch(/Oslo|ABC234/)

  await user.click(screen.getByRole('button', { name: 'Show answer' }))

  expect(screen.getByText('Oslo')).toBeTruthy()
  expect(screen.queryByText('Capital of Norway?')).toBeNull()
})

it('marks a question as used when it is done', async () => {
  const user = await openNorway()

  await user.click(screen.getByRole('button', { name: 'Done' }))

  expect(setQuestionUsed).toHaveBeenCalledWith({
    data: {
      code: 'ABC234',
      id: '00000000-0000-4000-8000-000000000000',
      categoryId: 'geography',
      row: 2,
      isUsed: true,
    },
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
    data: {
      code: 'ABC234',
      id: '00000000-0000-4000-8000-000000000000',
      categoryId: 'geography',
      row: 0,
      isUsed: false,
    },
  })
})

it('gives and takes the value of the open question', async () => {
  const user = await openNorway()

  await user.click(screen.getByRole('button', { name: 'Give Blue 300' }))
  await user.click(screen.getByRole('button', { name: 'Take 300 from Red' }))

  expect(changeScore).toHaveBeenCalledWith({
    data: {
      code: 'ABC234',
      id: '00000000-0000-4000-8000-000000000000',
      teamId: 'blue',
      amount: 300,
    },
  })
  expect(changeScore).toHaveBeenCalledWith({
    data: {
      code: 'ABC234',
      id: '00000000-0000-4000-8000-000000000000',
      teamId: 'red',
      amount: -300,
    },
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
  mockGame({ ...game, categories: [emptyCategory] })

  await renderPath('/games/ABC234/play')

  expect(screen.getByText('This board has no questions yet')).toBeTruthy()
})

it('returns to the board and marks the question before saving or reloading', async () => {
  const saving = createDeferred<null>()
  const reloading = createDeferred<Game>()
  vi.mocked(setQuestionUsed).mockReturnValue(saving.promise)
  const user = await openNorway()
  vi.mocked(getGame).mockReturnValue(reloading.promise)

  await user.click(screen.getByRole('button', { name: 'Done' }))
  expect(screen.getByRole('button', { name: 'Geography for 300, used' })).toBeTruthy()
  saving.resolve(null)
  await waitFor(() => expect(getGame).toHaveBeenCalledTimes(3))
  expect(screen.getByRole('button', { name: 'Geography for 300, used' })).toBeTruthy()

  const usedCategories = game.categories.map((category) => ({
    ...category,
    questions: category.questions.map((question) => question && { ...question, isUsed: true }),
  }))
  reloading.resolve({
    ...game,
    categories: usedCategories,
    teams: game.teams.map((team) => ({ ...team, score: 500 })),
  })
  await waitFor(() =>
    expect(screen.getByLabelText<HTMLInputElement>('Score for Red').value).toBe('500'),
  )
  expect(screen.getByRole('button', { name: 'Geography for 300, used' })).toBeTruthy()
})

it('restores the unused cell and reports a failed mark', async () => {
  vi.mocked(setQuestionUsed).mockRejectedValue(new Error('offline'))
  const user = await openNorway()

  await user.click(screen.getByRole('button', { name: 'Done' }))

  expect(screen.getByRole('alert').textContent).toContain('Could not save')
  expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Back to board' }))
  expect(screen.getByRole('button', { name: 'Geography for 300' })).toBeTruthy()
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
  mockGame({ ...game, teams })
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

function mockImageGame(revision = 'revision-1') {
  mockGame({
    ...game,
    categories: [
      {
        id: 'map',
        name: 'Map',
        questions: [
          {
            question: '',
            answer: 'Oslo',
            imageRevision: revision,
            imageSize: { width: 600, height: 400 },
            isUsed: false,
          },
        ],
      },
    ],
  })
}

it('asks to reload instead of showing a different image when the row has shifted', async () => {
  const user = userEvent.setup()
  mockImageGame()
  vi.mocked(getQuestionImage).mockResolvedValueOnce(new Response(null, { status: 409 }))
  await renderPath('/games/ABC234/play')
  await user.click(screen.getByRole('button', { name: 'Map for 100' }))
  expect(await screen.findByRole('button', { name: 'Reload board' })).toBeTruthy()
  expect(screen.queryByAltText('Question image')).toBeNull()
  expect(getQuestionImage).toHaveBeenCalledWith({
    data: { code: 'ABC234', categoryId: 'map', row: 0, revision: 'revision-1' },
  })
})

it('loads only on open, retries, enlarges and hides the question image on reveal', async () => {
  const user = userEvent.setup()
  mockImageGame('retry')
  vi.mocked(getQuestionImage)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue(new Response('image'))
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:map')
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  await renderPath('/games/ABC234/play')
  expect(getQuestionImage).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Map for 100' }))
  await user.click(await screen.findByRole('button', { name: 'Retry' }))
  await user.click(await screen.findByAltText('Question image'))
  expect(screen.getByRole('dialog')).toBeTruthy()
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Show answer' }))
  expect(screen.getByText('Oslo')).toBeTruthy()
  expect(screen.queryByAltText('Question image')).toBeNull()
})

async function openSong() {
  const song = { trackId: '0123456789abcdefghijkl' }
  mockGame({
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

it.each(['http://localhost:3000', 'https://board.example.org'])(
  'scans directly to Spotify from %s without timestamps or game data',
  async (origin) => {
    vi.stubGlobal('location', new URL('/games/ABC234/play', origin))
    expect(await openSong()).toBe('https://open.spotify.com/track/0123456789abcdefghijkl')
    expect(screen.queryByText(/Play from/)).toBeNull()
  },
)

it('preloads only after sustained hover and keeps a sized skeleton until the image loads', async () => {
  mockImageGame('hover')
  const request = createDeferred<Response>()
  vi.mocked(getQuestionImage).mockReturnValueOnce(request.promise)
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:hover')
  await renderPath('/games/ABC234/play')
  const button = screen.getByRole('button', { name: 'Map for 100' })
  vi.useFakeTimers()
  try {
    fireEvent.pointerEnter(button)
    vi.advanceTimersByTime(149)
    fireEvent.pointerLeave(button)
    vi.advanceTimersByTime(150)
    expect(getQuestionImage).not.toHaveBeenCalled()
    fireEvent.pointerEnter(button)
    vi.advanceTimersByTime(150)
    expect(getQuestionImage).toHaveBeenCalledTimes(1)
  } finally {
    vi.useRealTimers()
  }
  fireEvent.click(button)
  const skeleton = await screen.findByRole('status', { name: 'Loading image' })
  expect(skeleton.style.aspectRatio).toBe('600 / 400')
  request.resolve(new Response('image'))
  const img = await screen.findByAltText('Question image')
  expect(getQuestionImage).toHaveBeenCalledTimes(1)
  expect(skeleton.isConnected).toBe(true)
  fireEvent.load(img)
  expect(screen.queryByRole('status', { name: 'Loading image' })).toBeNull()
})

it('starts on touch and recovers from an unsuccessful preload', async () => {
  mockImageGame('touch')
  vi.mocked(getQuestionImage)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(new Response('image'))
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:touch')
  await renderPath('/games/ABC234/play')
  const button = screen.getByRole('button', { name: 'Map for 100' })
  fireEvent.pointerDown(button, { pointerType: 'touch' })
  expect(getQuestionImage).toHaveBeenCalledTimes(1)
  fireEvent.click(button)
  expect(await screen.findByAltText('Question image')).toBeTruthy()
  expect(getQuestionImage).toHaveBeenCalledTimes(2)
})

it('shows rapid score changes immediately and rolls back only the failed click', async () => {
  const first = createDeferred<null>()
  const second = createDeferred<null>()
  vi.mocked(changeScore)
    .mockImplementationOnce(async () => {
      await first.promise
      throw new Error('offline')
    })
    .mockReturnValueOnce(second.promise)
  const user = await openNorway()
  const score = screen.getByLabelText<HTMLInputElement>('Score for Red')
  await user.dblClick(screen.getByRole('button', { name: 'Give Red 300' }))
  expect(score.value).toBe('700')
  expect(changeScore).toHaveBeenCalledTimes(1)
  first.resolve(null)
  expect(await screen.findByRole('alert')).toBeTruthy()
  expect(changeScore).toHaveBeenCalledTimes(2)
  expect(score.value).toBe('400')
  mockGame({
    ...game,
    teams: game.teams.map((team) => ({ ...team, score: 450 })),
  })
  second.resolve(null)
  await waitFor(() => expect(score.value).toBe('450'))
})

it('keeps a newer score change visible through an earlier refresh', async () => {
  const refresh = createDeferred<Game>()
  const second = createDeferred<null>()
  vi.mocked(changeScore).mockResolvedValueOnce(null).mockReturnValueOnce(second.promise)
  const user = await openNorway()
  vi.mocked(getGame).mockReturnValueOnce(refresh.promise)
  const score = screen.getByLabelText<HTMLInputElement>('Score for Red')
  const give = screen.getByRole('button', { name: 'Give Red 300' })
  await user.click(give)
  await waitFor(() => expect(getGame).toHaveBeenCalledTimes(3))
  expect(score.value).toBe('400')
  await user.click(give)
  expect(score.value).toBe('700')
  refresh.resolve({ ...game, teams: game.teams.map((team) => ({ ...team, score: 400 })) })
  await waitFor(() => expect(changeScore).toHaveBeenCalledTimes(2))
  expect(score.value).toBe('700')
  await user.click(screen.getByRole('button', { name: 'End game' }))
  expect(screen.getAllByRole('listitem')[0]?.textContent).toBe('1Red700')
  mockGame({
    ...game,
    teams: game.teams.map((team) => ({ ...team, score: team.id === 'red' ? 700 : 500 })),
  })
  second.resolve(null)
  expect(await screen.findAllByText('500')).toHaveLength(2)
  expect(screen.getAllByRole('listitem')[0]?.textContent).toBe('1Red700')
})

it('retries only the refresh after a successful score change', async () => {
  const user = userEvent.setup()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const router = await renderPath('/games/ABC234/play')
  await user.click(screen.getByRole('button', { name: 'Geography for 300' }))
  vi.spyOn(router, 'invalidate').mockRejectedValueOnce(new Error('offline'))
  await user.click(screen.getByRole('button', { name: 'Give Red 300' }))
  expect(await screen.findByText('Could not load the game')).toBeTruthy()
  mockGame({
    ...game,
    teams: game.teams.map((team) => ({ ...team, score: 400 })),
  })
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  expect((await screen.findByLabelText<HTMLInputElement>('Score for Red')).value).toBe('400')
  expect(changeScore).toHaveBeenCalledTimes(1)
})

it('loads an image-only answer only after reveal', async () => {
  const user = userEvent.setup()
  mockGame({
    ...game,
    categories: [
      {
        id: 'art',
        name: 'Art',
        questions: [
          {
            question: 'Which painting?',
            answer: '',
            answerImageRevision: 'painting',
            isUsed: false,
          },
        ],
      },
    ],
  })
  vi.mocked(getQuestionImage).mockResolvedValueOnce(new Response('painting'))
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:painting')
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  await renderPath('/games/ABC234/play')
  await user.click(screen.getByRole('button', { name: 'Art for 100' }))
  expect(getQuestionImage).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Show answer' }))
  expect(await screen.findByAltText('Answer image')).toBeTruthy()
  expect(getQuestionImage).toHaveBeenCalledWith({
    data: { code: 'ABC234', categoryId: 'art', row: 0, revision: 'painting' },
  })
})

// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Game } from '../game'
import {
  addTeam,
  addCategory,
  addRow,
  deleteCategory,
  deleteRow,
  deleteTeam,
  getGame,
  getQuestionImage,
  moveCategory,
  moveQuestion,
  renameCategory,
  renameTeam,
  resetGame,
  saveQuestion,
  setAscendingOrder,
  uploadQuestion,
} from '../game.functions'
import { createDeferred } from './create-deferred'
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
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('shows the code, categories, teams, and every question with its answer', async () => {
  await renderPath('/games/ABC234')

  expect(screen.getByRole('heading', { name: 'ABC234' })).toBeTruthy()
  expect(screen.getByDisplayValue('Geography')).toBeTruthy()
  expect(screen.getByDisplayValue('Blue')).toBeTruthy()
  expect(screen.getByText('Capital of Norway?')).toBeTruthy()
  expect(screen.getByText('Oslo')).toBeTruthy()
  expect(screen.getByText('3 of 4 questions left to write')).toBeTruthy()
})

it('lets the editor opt into ascending question order', async () => {
  const user = userEvent.setup()
  await renderPath('/games/ABC234')
  const setting = screen.getByRole('checkbox', { name: 'Require ascending question order' })
  expect(setting.getAttribute('aria-checked')).toBe('false')
  await user.click(setting)
  expect(setAscendingOrder).toHaveBeenCalledWith({
    data: { code: game.code, requiresAscendingOrder: true, version: 0 },
  })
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
      version: 0,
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
  expect(deleteRow).toHaveBeenCalledWith({ data: { code: 'ABC234', row: 1, version: 0 } })

  await user.click(screen.getByRole('button', { name: 'Delete category Geography' }))
  expect(deleteCategory).not.toHaveBeenCalled()
  await user.click(
    within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete category' }),
  )
  expect(deleteCategory).toHaveBeenCalledWith({
    data: { code: 'ABC234', categoryId: 'geography', version: 0 },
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
    data: { code: 'ABC234', teamId: 'red', name: 'Green', version: 0 },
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

  expect(resetGame).toHaveBeenCalledWith({ data: { code: 'ABC234', version: 0 } })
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

it('deletes only one row when delete is clicked twice', async () => {
  const user = userEvent.setup()
  const deleting = createDeferred<null>()
  vi.mocked(deleteRow).mockReturnValue(deleting.promise)
  await renderPath('/games/ABC234')

  await user.dblClick(screen.getByRole('button', { name: 'Delete row 200' }))

  expect(deleteRow).toHaveBeenCalledTimes(1)
  deleting.resolve(null)
  await waitFor(() =>
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Delete row 200' }).disabled).toBe(
      false,
    ),
  )
})

it('shows the edited question before saving and reconciles with the server', async () => {
  const user = userEvent.setup()
  const saving = createDeferred<null>()
  vi.mocked(saveQuestion).mockReturnValue(saving.promise)
  await renderPath('/games/ABC234')
  await user.click(screen.getByRole('button', { name: 'Geography for 100' }))
  await user.type(screen.getByLabelText('Answer'), '!')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByText('Oslo!')).toBeTruthy()
  saving.resolve(null)
  expect(await screen.findByText('Oslo')).toBeTruthy()
})

it('shows the saved name again when renaming fails', async () => {
  const user = userEvent.setup()
  vi.mocked(renameTeam).mockRejectedValue(new Error('offline'))
  await renderPath('/games/ABC234')
  const name = screen.getByLabelText<HTMLInputElement>('Name of team Red')

  await user.clear(name)
  await user.type(name, 'Green{Enter}')

  expect(screen.getByRole('alert').textContent).toContain('Could not save')
  expect(screen.getByLabelText<HTMLInputElement>('Name of team Red').value).toBe('Red')
})

it('offers to try again when the game cannot be loaded', async () => {
  const user = userEvent.setup()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.mocked(getGame).mockRejectedValueOnce(new Error('offline'))
  await renderPath('/games/ABC234')

  await user.click(screen.getByRole('button', { name: 'Try again' }))

  expect(await screen.findByRole('heading', { name: 'ABC234' })).toBeTruthy()
})

function stubImageProcessing() {
  vi.stubGlobal('createImageBitmap', async () => ({ width: 10, height: 10, close: vi.fn() }))
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      getContext() {
        return { drawImage: vi.fn() }
      }
      async convertToBlob() {
        return new Blob(['encoded'], { type: 'image/avif' })
      }
    },
  )
  const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview')
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  return { create, revoke }
}

it('previews a local image and retries an image-only save without losing it', async () => {
  const user = userEvent.setup()
  stubImageProcessing()
  vi.mocked(uploadQuestion).mockRejectedValueOnce(new Error('offline'))
  await renderPath('/games/ABC234')
  await user.click(screen.getByRole('button', { name: 'Music for 200, empty' }))
  await user.upload(
    screen.getByLabelText('Add image'),
    new File([new Uint8Array([255, 216, 255])], 'photo.jpg', { type: 'image/jpeg' }),
  )
  expect((await screen.findByAltText('Question image')).getAttribute('src')).toBe('blob:preview')
  expect(uploadQuestion).not.toHaveBeenCalled()
  await user.type(screen.getByLabelText('Answer'), 'Bergen')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('alert')).toBeTruthy()
  expect(screen.getByAltText('Question image')).toBeTruthy()
  const upload = createDeferred<null>()
  vi.mocked(uploadQuestion).mockReturnValueOnce(upload.promise)
  await user.click(screen.getByRole('button', { name: 'Save' }))
  const data = vi.mocked(uploadQuestion).mock.calls[1]?.[0].data
  expect(screen.getByRole('button', { name: 'Music for 200, image' })).toBeTruthy()
  const saved = structuredClone(game)
  const music = saved.categories.find((category) => category.id === 'music')
  if (!music) throw new Error('Missing music category')
  music.questions[1] = { question: '', answer: 'Bergen', imageRevision: 'uploaded', isUsed: false }
  vi.mocked(getGame).mockResolvedValue(saved)
  upload.resolve(null)
  await waitFor(() =>
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Music for 200, image' }).disabled,
    ).toBe(false),
  )
  expect(data?.get('answer')).toBe('Bergen')
  expect(data?.get('question')).toBe('')
  expect(data?.get('image')).toMatchObject({ type: 'image/avif', size: 7 })
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('keeps a pending image-only clue editable after moving it', async () => {
  const user = userEvent.setup()
  stubImageProcessing()
  const upload = createDeferred<null>()
  vi.mocked(uploadQuestion).mockReturnValueOnce(upload.promise)
  await renderPath('/games/ABC234')
  await user.click(screen.getByRole('button', { name: 'Music for 200, empty' }))
  await user.upload(
    screen.getByLabelText('Add image'),
    new File([new Uint8Array([255, 216, 255])], 'photo.jpg', { type: 'image/jpeg' }),
  )
  await user.type(screen.getByLabelText('Answer'), 'Bergen')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  fireEvent.keyDown(screen.getByRole('button', { name: 'Music for 200, image' }), {
    key: 'ArrowUp',
  })
  await user.click(screen.getByRole('button', { name: 'Music for 100, image' }))
  expect(screen.getByLabelText('Replace image')).toBeTruthy()
  expect(await screen.findByAltText('Question image')).toBeTruthy()
  await user.type(screen.getByLabelText('Answer'), '!')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByText('Bergen!')).toBeTruthy()
  upload.resolve(null)
  await waitFor(() => expect(saveQuestion).toHaveBeenCalledTimes(1))
  expect(uploadQuestion).toHaveBeenCalledTimes(1)
})

it('indicates an image without fetching it and prevents removing the only clue', async () => {
  const user = userEvent.setup()
  vi.mocked(getGame).mockResolvedValue({
    ...game,
    categories: [
      {
        id: 'music',
        name: 'Music',
        questions: [{ question: '', answer: 'Grieg', imageRevision: 'revision-1', isUsed: false }],
      },
    ],
  })
  vi.mocked(getQuestionImage).mockRejectedValue(new Error('offline'))
  await renderPath('/games/ABC234')
  expect(getQuestionImage).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Music for 100, image' }))
  await user.click(screen.getByRole('button', { name: 'Remove image' }))
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByRole('alert').textContent).toBe(
    'Enter a question, add an image, or add a song.',
  )
  expect(saveQuestion).not.toHaveBeenCalled()
})

it('pastes a clue, replaces it by drop and discards both previews on cancel', async () => {
  const user = userEvent.setup()
  const { create, revoke } = stubImageProcessing()
  create.mockReturnValueOnce('blob:first').mockReturnValueOnce('blob:second')
  await renderPath('/games/ABC234')
  await user.click(screen.getByRole('button', { name: 'Geography for 100' }))
  const dialog = screen.getByRole('dialog')
  const file = new File([new Uint8Array([255, 216, 255])], 'photo.jpg', { type: 'image/jpeg' })
  fireEvent.paste(screen.getByLabelText('Question'), { clipboardData: { files: [file] } })
  expect((await screen.findByAltText('Question image')).getAttribute('src')).toBe('blob:first')
  const replacement = new File([file], 'replacement.jpg', { type: file.type })
  fireEvent.drop(dialog, { dataTransfer: { files: [replacement] } })
  await waitFor(() =>
    expect(screen.getByAltText('Question image').getAttribute('src')).toBe('blob:second'),
  )
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(uploadQuestion).not.toHaveBeenCalled()
  expect(saveQuestion).not.toHaveBeenCalled()
  expect(revoke).toHaveBeenCalledWith('blob:first')
  expect(revoke).toHaveBeenCalledWith('blob:second')
})

async function submitSong(link: string) {
  const user = userEvent.setup()
  await renderPath('/games/ABC234')
  await user.click(screen.getByRole('button', { name: 'Geography for 100' }))
  await user.click(screen.getByRole('button', { name: 'Add song' }))
  await user.type(screen.getByLabelText('Spotify track link'), link)
  expect(screen.queryByLabelText(/mm:ss/)).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Save' }))
}

it('saves a Spotify track as the only clue', async () => {
  const user = userEvent.setup()
  await renderPath('/games/ABC234')
  await user.click(screen.getByRole('button', { name: 'Music for 100, empty' }))
  await user.type(screen.getByLabelText('Answer'), 'Grieg')
  await user.click(screen.getByRole('button', { name: 'Add song' }))
  await user.type(
    screen.getByLabelText('Spotify track link'),
    'https://open.spotify.com/track/0123456789abcdefghijkl',
  )
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(saveQuestion).toHaveBeenCalledWith({
    data: {
      code: 'ABC234',
      categoryId: 'music',
      row: 0,
      question: '',
      answer: 'Grieg',
      version: 0,
      song: { trackId: '0123456789abcdefghijkl' },
    },
  })
})

it('prevents removing a song when it is the only clue', async () => {
  const user = userEvent.setup()
  const song = { trackId: '0123456789abcdefghijkl' }
  vi.mocked(getGame).mockResolvedValue({
    ...game,
    categories: [
      {
        id: 'music',
        name: 'Music',
        questions: [{ question: '', answer: 'Grieg', song, isUsed: false }],
      },
    ],
  })
  await renderPath('/games/ABC234')
  await user.click(screen.getByRole('button', { name: 'Music for 100, song' }))
  await user.click(screen.getByRole('button', { name: 'Remove song' }))
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByRole('alert').textContent).toBe(
    'Enter a question, add an image, or add a song.',
  )
  expect(saveQuestion).not.toHaveBeenCalled()
})

it('attaches a Spotify track without sharing tracking parameters', async () => {
  await submitSong('https://open.spotify.com/track/0123456789abcdefghijkl?si=test')
  expect(saveQuestion).toHaveBeenCalledWith({
    data: {
      code: 'ABC234',
      categoryId: 'geography',
      row: 0,
      question: 'Capital of Norway?',
      answer: 'Oslo',
      version: 0,
      song: { trackId: '0123456789abcdefghijkl' },
    },
  })
})

it('rejects a playlist link and keeps the song link available to correct', async () => {
  await submitSong('https://open.spotify.com/playlist/0123456789abcdefghijkl')
  expect(screen.getByRole('alert').textContent).toBe('Enter a Spotify track link.')
  expect(
    screen.getByDisplayValue('https://open.spotify.com/playlist/0123456789abcdefghijkl'),
  ).toBeTruthy()
  expect(saveQuestion).not.toHaveBeenCalled()
})

it('previews the original before encoding completes and uploads the song with the image', async () => {
  const user = userEvent.setup()
  stubImageProcessing()
  const encoding = createDeferred<Blob>()
  vi.spyOn(OffscreenCanvas.prototype, 'convertToBlob').mockReturnValue(encoding.promise)
  await renderPath('/games/ABC234')
  await user.click(screen.getByRole('button', { name: 'Geography for 100' }))
  await user.click(screen.getByRole('button', { name: 'Add song' }))
  await user.type(
    screen.getByLabelText('Spotify track link'),
    'https://open.spotify.com/track/0123456789abcdefghijkl',
  )
  await user.upload(
    screen.getByLabelText('Add image'),
    new File([new Uint8Array([255, 216, 255])], 'photo.jpg', { type: 'image/jpeg' }),
  )
  expect(await screen.findByAltText('Question image')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(true)
  encoding.resolve(new Blob(['encoded'], { type: 'image/webp' }))
  await waitFor(() => expect(screen.queryByText('Preparing…')).toBeNull())
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(vi.mocked(uploadQuestion).mock.calls[0]?.[0].data.get('trackId')).toBe(
    '0123456789abcdefghijkl',
  )
})

it('warms the saved editor image on focus and reuses it when reopened', async () => {
  const user = userEvent.setup()
  vi.mocked(getGame).mockResolvedValue({
    ...game,
    categories: [
      {
        id: 'music',
        name: 'Music',
        questions: [
          {
            question: '',
            answer: 'Grieg',
            imageRevision: 'editor',
            imageSize: { width: 12, height: 16 },
            isUsed: false,
          },
        ],
      },
    ],
  })
  vi.mocked(getQuestionImage).mockResolvedValueOnce(new Response('image'))
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:editor')
  await renderPath('/games/ABC234')
  const button = screen.getByRole('button', { name: 'Music for 100, image' })
  vi.useFakeTimers()
  try {
    fireEvent.focus(button)
    vi.advanceTimersByTime(149)
    expect(getQuestionImage).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(getQuestionImage).toHaveBeenCalledTimes(1)
  } finally {
    vi.useRealTimers()
  }
  await user.click(button)
  expect(await screen.findByAltText('Question image')).toBeTruthy()
  expect(screen.getByRole('status', { name: 'Loading image' }).style.aspectRatio).toBe('12 / 16')
  await user.keyboard('{Escape}')
  await user.click(button)
  expect(await screen.findByAltText('Question image')).toBeTruthy()
  expect(getQuestionImage).toHaveBeenCalledTimes(1)
})

it('shows additions immediately and removes them if rejected', async () => {
  const saving = createDeferred<null>()
  const reject = async () => {
    await saving.promise
    throw new Error('offline')
  }
  vi.mocked(addTeam).mockImplementation(reject)
  vi.mocked(addCategory).mockImplementation(reject)
  vi.mocked(addRow).mockImplementation(reject)
  const user = userEvent.setup()
  await renderPath('/games/ABC234')
  await user.click(screen.getByRole('button', { name: 'Add team' }))
  await user.click(screen.getByRole('button', { name: 'Add category' }))
  await user.click(screen.getByRole('button', { name: 'Add row' }))
  expect(screen.getByDisplayValue('Team 3')).toBeTruthy()
  expect(screen.getByDisplayValue('Category 3')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Category 3 for 300, empty' })).toBeTruthy()
  saving.resolve(null)
  await waitFor(() => expect(screen.queryByText('300')).toBeNull())
  expect(screen.queryByDisplayValue('Team 3')).toBeNull()
  expect(screen.queryByDisplayValue('Category 3')).toBeNull()
  expect(screen.getByRole('alert')).toBeTruthy()
})

it('restores a failed draft without interrupting the next question', async () => {
  const saving = createDeferred<null>()
  vi.mocked(saveQuestion).mockImplementationOnce(async () => {
    await saving.promise
    throw new Error('offline')
  })
  const user = userEvent.setup()
  await renderPath('/games/ABC234')
  await user.click(screen.getByRole('button', { name: 'Geography for 100' }))
  await user.type(screen.getByLabelText('Answer'), '!')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await user.click(screen.getByRole('button', { name: 'Music for 200, empty' }))
  await user.type(screen.getByLabelText('Question'), 'Next question')
  saving.resolve(null)
  expect(await screen.findByText('Oslo')).toBeTruthy()
  expect(screen.getByDisplayValue('Next question')).toBeTruthy()
  await user.keyboard('{Escape}')
  expect(await screen.findByRole('alert')).toBeTruthy()
  expect(screen.getByDisplayValue('Oslo!')).toBeTruthy()
})

function drag(
  source: HTMLElement,
  target: HTMLElement,
  action: 'drop' | 'cancel' | 'touch' = 'drop',
) {
  // jsdom has no layout, so give the drop target a hit area.
  const rect = vi
    .spyOn(target, 'getBoundingClientRect')
    .mockReturnValue(new DOMRect(100, 100, 80, 80))
  const start = { clientX: 10, clientY: 10 }
  const end = { clientX: 120, clientY: 120 }
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  try {
    if (action === 'touch') {
      fireEvent.touchStart(source, { touches: [start] })
      act(() => {
        vi.advanceTimersByTime(200)
      })
      fireEvent.touchMove(source, { touches: [end] })
      fireEvent.touchEnd(source, { changedTouches: [end] })
    } else {
      fireEvent.mouseDown(source, start)
      fireEvent.mouseMove(document, { clientX: 25, clientY: 25 })
      fireEvent.mouseMove(document, end)
      if (action === 'cancel') fireEvent.keyDown(document, { code: 'Escape' })
      fireEvent.mouseUp(document, end)
    }
    // dnd kit briefly intercepts clicks on the document after a drag.
    act(() => {
      vi.advanceTimersByTime(50)
    })
  } finally {
    vi.useRealTimers()
    rect.mockRestore()
  }
}

it('queues keyboard moves behind a drop and keeps focus on the moved question', async () => {
  const saving = createDeferred<null>()
  vi.mocked(moveQuestion).mockReturnValueOnce(saving.promise)
  await renderPath('/games/ABC234')
  drag(
    screen.getByRole('button', { name: 'Geography for 100' }),
    screen.getByRole('button', { name: 'Geography for 200, empty' }),
  )
  const moved = screen.getByRole('button', { name: 'Geography for 200' })
  moved.focus()
  fireEvent.keyDown(moved, { key: 'ArrowUp' })
  expect(document.activeElement?.textContent).toContain('Oslo')
  expect(moveQuestion).toHaveBeenCalledTimes(1)
  saving.resolve(null)
  await waitFor(() =>
    expect(moveQuestion).toHaveBeenLastCalledWith({
      data: { code: game.code, categoryId: 'geography', row: 1, toRow: 0, version: 1 },
    }),
  )
})

it('moves new columns and edits new rows before creation finishes', async () => {
  const saving = createDeferred<null>()
  vi.mocked(addCategory).mockReturnValueOnce(saving.promise)
  const user = userEvent.setup()
  await renderPath('/games/ABC234')
  await user.click(screen.getByRole('button', { name: 'Add category' }))
  await user.click(screen.getByRole('button', { name: 'Add row' }))
  fireEvent.keyDown(screen.getByRole('button', { name: 'Move category Category 3' }), {
    key: 'ArrowLeft',
  })
  expect(screen.getAllByRole('button', { name: /for 300/ })[1]?.getAttribute('aria-label')).toBe(
    'Category 3 for 300, empty',
  )
  await user.click(screen.getByRole('button', { name: 'Category 3 for 300, empty' }))
  await user.type(screen.getByLabelText('Question'), 'Capital?')
  await user.type(screen.getByLabelText('Answer'), 'Paris')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByText('Paris')).toBeTruthy()
  expect(addRow).not.toHaveBeenCalled()
  saving.resolve(null)
  await waitFor(() => expect(saveQuestion).toHaveBeenCalledTimes(1))
  const categoryId = vi.mocked(addCategory).mock.calls[0]?.[0].data.categoryId
  expect(categoryId).toBeTruthy()
  expect(moveCategory).toHaveBeenCalledWith({
    data: { code: game.code, categoryId, toIndex: 1, version: 2 },
  })
  expect(saveQuestion).toHaveBeenCalledWith({
    data: {
      code: game.code,
      categoryId,
      row: 2,
      question: 'Capital?',
      answer: 'Paris',
      version: 3,
    },
  })
})

it('discards an unfinished rename when the move before it fails', async () => {
  const saving = createDeferred<null>()
  vi.mocked(moveCategory).mockImplementationOnce(async () => {
    await saving.promise
    throw new Error('offline')
  })
  await renderPath('/games/ABC234')
  fireEvent.keyDown(screen.getByRole('button', { name: 'Move category Music' }), {
    key: 'ArrowLeft',
  })
  fireEvent.change(screen.getByDisplayValue('Music'), { target: { value: 'Jazz' } })
  saving.resolve(null)
  await screen.findByRole('alert')
  expect(screen.queryByDisplayValue('Jazz')).toBeNull()
  fireEvent.blur(screen.getByDisplayValue('Music'))
  expect(renameCategory).not.toHaveBeenCalled()
})

it('keeps a confirmed move and discards edits after a failed row change', async () => {
  const saving = createDeferred<null>()
  vi.mocked(moveQuestion).mockReturnValueOnce(saving.promise)
  vi.mocked(addRow).mockRejectedValueOnce(new Error('Game changed'))
  await renderPath('/games/ABC234')
  const remote = structuredClone(game)
  remote.categories[0]?.questions.reverse()
  vi.mocked(getGame).mockResolvedValue({ ...remote, version: 2, requiresAscendingOrder: true })
  fireEvent.keyDown(screen.getByRole('button', { name: 'Geography for 100' }), { key: 'ArrowDown' })
  fireEvent.click(screen.getByRole('button', { name: 'Add row' }))
  fireEvent.keyDown(screen.getByRole('button', { name: 'Geography for 200' }), { key: 'ArrowDown' })
  expect(screen.getByRole('button', { name: 'Geography for 300' }).textContent).toContain('Oslo')
  saving.resolve(null)
  await screen.findByRole('alert')
  expect(screen.getByRole('button', { name: 'Geography for 200' }).textContent).toContain('Oslo')
  expect(screen.getByRole('checkbox').getAttribute('aria-checked')).toBe('true')
  expect(moveQuestion).toHaveBeenCalledTimes(1)
  fireEvent.keyDown(screen.getByRole('button', { name: 'Geography for 200' }), { key: 'ArrowUp' })
  expect(moveQuestion).toHaveBeenLastCalledWith({
    data: { code: game.code, categoryId: 'geography', row: 1, toRow: 0, version: 2 },
  })
})

it('keeps the confirmed team deletion visible if the refresh fails', async () => {
  vi.mocked(getGame).mockResolvedValueOnce({
    ...game,
    teams: [...game.teams, { id: 'green', name: 'Green', score: 0 }],
  })
  await renderPath('/games/ABC234')
  vi.mocked(getGame).mockRejectedValueOnce(new Error('offline'))
  fireEvent.click(screen.getByRole('button', { name: 'Delete team Red' }))
  await screen.findByRole('button', { name: 'Retry' })
  expect(screen.queryByDisplayValue('Red')).toBeNull()
  expect(deleteTeam).toHaveBeenCalledTimes(1)
})

it('retries a failed refresh without resending or reporting a confirmed move as failed', async () => {
  await renderPath('/games/ABC234')
  vi.mocked(getGame)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue({ ...game, version: 1, categories: [...game.categories].reverse() })
  fireEvent.keyDown(screen.getByRole('button', { name: 'Move category Music' }), {
    key: 'ArrowLeft',
  })
  const retry = await screen.findByRole('button', { name: 'Retry' })
  expect(screen.getAllByRole('button', { name: /for 100/ })[1]?.textContent).toContain('Oslo')
  fireEvent.click(retry)
  await screen.findByRole('link', { name: 'Play' })
  expect(screen.queryByRole('alert')).toBeNull()
  expect(moveCategory).toHaveBeenCalledTimes(1)
})

it('discards later edits on conflict and blocks editing until retry succeeds', async () => {
  const saving = createDeferred<null>()
  vi.mocked(moveCategory).mockImplementationOnce(async () => {
    await saving.promise
    throw new Error('Game changed')
  })
  await renderPath('/games/ABC234')
  vi.mocked(getGame)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue({ ...game, version: 1, requiresAscendingOrder: true })
  fireEvent.keyDown(screen.getByRole('button', { name: 'Move category Music' }), {
    key: 'ArrowLeft',
  })
  fireEvent.click(screen.getByRole('button', { name: 'Add row' }))
  expect(screen.getByText('300')).toBeTruthy()
  saving.resolve(null)
  const retry = await screen.findByRole('button', { name: 'Retry' })
  expect(screen.queryByText('300')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Add row' }))
  expect(screen.queryByText('300')).toBeNull()
  fireEvent.click(retry)
  await waitFor(() =>
    expect(screen.getByRole('checkbox').getAttribute('aria-checked')).toBe('true'),
  )
  expect(addRow).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Add row' }))
  expect(screen.getByText('300')).toBeTruthy()
  expect(addRow).toHaveBeenCalledTimes(1)
})

it('moves a column when its handle is dropped on another category name', async () => {
  await renderPath('/games/ABC234')
  const source = screen.getByRole('button', { name: 'Move category Music' })
  const target = screen.getByDisplayValue('Geography')
  vi.mocked(getGame).mockResolvedValue({ ...game, categories: [...game.categories].reverse() })
  if (!target.parentElement) throw new Error('Missing category heading')
  drag(source, target.parentElement)
  expect(moveCategory).toHaveBeenCalledWith({
    data: { code: game.code, categoryId: 'music', toIndex: 0, version: 0 },
  })
  await waitFor(() =>
    expect(screen.getAllByRole('button', { name: /for 100/ })[1]?.textContent).toContain('Oslo'),
  )
})

it('keeps the category order if saving a move fails', async () => {
  vi.mocked(moveCategory).mockRejectedValue(new Error('offline'))
  await renderPath('/games/ABC234')
  const source = screen.getByRole('button', { name: 'Move category Geography' })
  fireEvent.keyDown(source, { key: 'ArrowRight' })
  expect(await screen.findByRole('alert')).toBeTruthy()
  expect(screen.getAllByRole('button', { name: /for 100/ })[0]?.textContent).toContain('Oslo')
})

it('moves a question to the dropped point value and keeps it there after refresh', async () => {
  const saving = createDeferred<null>()
  vi.mocked(moveQuestion).mockReturnValueOnce(saving.promise)
  await renderPath('/games/ABC234')
  const source = screen.getByRole('button', { name: 'Geography for 100' })
  const target = screen.getByRole('button', { name: 'Geography for 200, empty' })
  const saved = structuredClone(game)
  saved.version = 1
  saved.categories[0]?.questions.reverse()
  vi.mocked(getGame).mockResolvedValue(saved)

  const animate = vi.fn()
  const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'animate')
  Object.defineProperty(HTMLElement.prototype, 'animate', { value: animate, configurable: true })
  try {
    drag(source, target)
    expect(moveQuestion).toHaveBeenCalledWith({
      data: { code: 'ABC234', categoryId: 'geography', row: 0, toRow: 1, version: 0 },
    })
    const moved = screen.getByRole('button', { name: 'Geography for 200' })
    expect(within(moved).getByText('Oslo')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Geography for 100, empty' })).toBeTruthy()
    expect(animate.mock.contexts.filter((node) => node === moved)).toHaveLength(1)
    animate.mockClear()
    saving.resolve(null)
    await screen.findByRole('link', { name: 'Play' })
    expect(screen.getByRole('button', { name: 'Geography for 200' })).toBe(moved)
    expect(animate).not.toHaveBeenCalled()
  } finally {
    if (original) Object.defineProperty(HTMLElement.prototype, 'animate', original)
    else Reflect.deleteProperty(HTMLElement.prototype, 'animate')
  }
})

it('ignores drops in another category and keeps the question if saving fails', async () => {
  vi.mocked(moveQuestion).mockRejectedValue(new Error('offline'))
  await renderPath('/games/ABC234')
  const source = screen.getByRole('button', { name: 'Geography for 100' })
  const other = screen.getByRole('button', { name: 'Music for 200, empty' })
  drag(source, other)
  expect(moveQuestion).not.toHaveBeenCalled()

  drag(source, screen.getByRole('button', { name: 'Geography for 200, empty' }))
  expect((await screen.findByRole('alert')).textContent).toContain('Could not save')
  expect(
    within(screen.getByRole('button', { name: 'Geography for 100' })).getByText('Oslo'),
  ).toBeTruthy()
})

it('cancels a question drag with Escape and supports moving by keyboard', async () => {
  await renderPath('/games/ABC234')
  const source = screen.getByRole('button', { name: 'Geography for 100' })
  drag(source, screen.getByRole('button', { name: 'Geography for 200, empty' }), 'cancel')
  fireEvent.keyDown(source, { key: 'ArrowUp' })
  expect(moveQuestion).not.toHaveBeenCalled()
  const saved = structuredClone(game)
  saved.categories[0]?.questions.reverse()
  vi.mocked(getGame).mockResolvedValue(saved)
  fireEvent.keyDown(source, { key: 'ArrowDown' })
  expect(moveQuestion).toHaveBeenCalledWith({
    data: { code: game.code, categoryId: 'geography', row: 0, toRow: 1, version: 0 },
  })
  expect(await screen.findByRole('button', { name: 'Geography for 200' })).toBeTruthy()
})

it('swaps occupied cells after a touch long press', async () => {
  const board = structuredClone(game)
  const geography = board.categories[0]
  if (!geography) throw new Error('Missing category')
  geography.questions[1] = { question: 'Capital of Sweden?', answer: 'Stockholm', isUsed: false }
  vi.mocked(getGame).mockResolvedValue(board)
  await renderPath('/games/ABC234')
  const saved = structuredClone(board)
  saved.categories[0]?.questions.reverse()
  vi.mocked(getGame).mockResolvedValue(saved)
  drag(
    screen.getByRole('button', { name: 'Geography for 100' }),
    screen.getByRole('button', { name: 'Geography for 200' }),
    'touch',
  )
  expect(moveQuestion).toHaveBeenCalledWith({
    data: { code: game.code, categoryId: 'geography', row: 0, toRow: 1, version: 0 },
  })
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Geography for 100' }).textContent).toContain(
      'Stockholm',
    ),
  )
})

it('pastes an image into the answer and saves it without answer text', async () => {
  const user = userEvent.setup()
  stubImageProcessing()
  await renderPath('/games/ABC234')
  await user.click(screen.getByRole('button', { name: 'Music for 200, empty' }))
  await user.type(screen.getByLabelText('Question'), 'Which composer?')
  const file = new File([new Uint8Array([255, 216, 255])], 'photo.jpg', { type: 'image/jpeg' })
  fireEvent.paste(screen.getByLabelText('Answer'), { clipboardData: { files: [file] } })
  expect(await screen.findByAltText('Answer image')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Save' }))
  const data = vi.mocked(uploadQuestion).mock.calls[0]?.[0].data
  expect(data?.get('answer')).toBe('')
  expect(data?.get('answerImage')).toMatchObject({ type: 'image/avif' })
  expect(data?.has('image')).toBe(false)
})

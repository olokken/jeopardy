// @vitest-environment jsdom
import { act, cleanup, screen, fireEvent } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { getGame, saveQuestion } from '../game.functions'
import { renderPath } from './render-path'

vi.mock('@/env/server', () => ({
  env: { VITE_CONVEX_URL: 'http://127.0.0.1:3210', SERVER_KEY: 'test' },
}))
vi.mock('../game.functions')
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('keeps drafts through a disconnect and takes saved changes in untouched fields after reconnect', async () => {
  const streams: FakeStream[] = []
  class FakeStream extends EventTarget {
    onerror?: () => void
    onmessage?: (message: MessageEvent<string>) => void
    constructor(readonly url: string) {
      super()
      streams.push(this)
    }
    close = vi.fn()
  }
  vi.stubGlobal('EventSource', FakeStream)
  vi.stubGlobal('scrollTo', vi.fn())
  const game = {
    code: 'ABC234',
    rowCount: 1,
    categories: [
      {
        id: 'c',
        name: 'Cities',
        questions: [{ question: 'Capital?', answer: 'Oslo', isUsed: false }],
      },
    ],
    teams: [{ id: 'r', name: 'Red', score: 0 }],
  }
  vi.mocked(getGame).mockResolvedValue(game)
  await renderPath('/games/ABC234')
  expect(screen.getByRole('link', { name: 'Open display' }).getAttribute('target')).toBe('_blank')
  fireEvent.click(screen.getByRole('button', { name: /Cities for 100/ }))
  fireEvent.change(screen.getByLabelText('Question'), { target: { value: 'My draft' } })
  vi.useFakeTimers()
  act(() => {
    streams[0]?.onerror?.()
  })
  expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(true)
  act(() => {
    vi.advanceTimersByTime(1600)
  })
  const updated = {
    ...game,
    categories: [
      {
        id: 'c',
        name: 'Norway',
        questions: [{ question: 'Remote', answer: 'Bergen', isUsed: false }],
      },
    ],
  }
  act(() => {
    streams[1]?.onmessage?.(new MessageEvent('message', { data: JSON.stringify(updated) }))
  })
  expect(screen.getByDisplayValue('My draft')).toBeTruthy()
  expect(screen.getByDisplayValue('Bergen')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(false)
  expect(screen.queryByText('Reconnecting…')).toBeNull()
  act(() => {
    streams[1]?.onmessage?.(
      new MessageEvent('message', { data: JSON.stringify({ ...updated, version: 1 }) }),
    )
  })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByRole('alert').textContent).toContain('changed')
  expect(saveQuestion).not.toHaveBeenCalled()
})

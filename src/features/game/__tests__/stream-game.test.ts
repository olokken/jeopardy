import { expect, it, vi } from 'vitest'
import { streamGame } from '../stream-game.server'

const subscription = vi.hoisted(() => ({
  publish: (_game: unknown) => {},
  unsubscribe: vi.fn(),
  disconnect: vi.fn(),
}))
vi.mock('@/env/server', () => ({
  env: { VITE_CONVEX_URL: 'http://127.0.0.1:3210', SERVER_KEY: 'private-key' },
}))
vi.mock('convex/browser', () => ({
  ConvexClient: class {
    subscribeToConnectionState() {
      return subscription.disconnect
    }
    onUpdate(_query: unknown, args: unknown, callback: (game: unknown) => void) {
      expect(args).toEqual({ serverKey: 'private-key', code: 'ABC234' })
      subscription.publish = callback
      return subscription.unsubscribe
    }
  },
}))
it('streams public game fields and releases the subscription when the viewer leaves', async () => {
  const abort = new AbortController()
  const response = streamGame('ABC234', abort.signal)
  expect(response.headers.get('Content-Type')).toBe('text/event-stream')
  const reader = response.body?.getReader()
  const decoder = new TextDecoder()
  await reader?.read()
  const game = {
    code: 'ABC234',
    rowCount: 1,
    categories: [
      {
        id: 'city',
        name: 'Cities',
        questions: [
          { question: 'Capital?', answer: 'Oslo', isUsed: false, imageId: 'private-storage' },
        ],
      },
    ],
    teams: [],
  }
  subscription.publish(game)
  const snapshot = decoder.decode((await reader?.read())?.value)
  expect(snapshot).toContain('Cities')
  expect(snapshot).not.toContain('private')
  subscription.publish({ ...game, play: { type: 'ranking' } })
  expect(decoder.decode((await reader?.read())?.value)).toContain('ranking')
  abort.abort()
  expect((await reader?.read())?.done).toBe(true)
  expect(subscription.unsubscribe).toHaveBeenCalledOnce()
  expect(subscription.disconnect).toHaveBeenCalledOnce()
})

import { ConvexClient } from 'convex/browser'
import { api } from '../../../convex/_generated/api'
import { env } from '@/env/server'
import { liveGameSchema } from './game'

let client: ConvexClient | undefined

export function streamGame(code: string, signal: AbortSignal) {
  // Convex shares one upstream subscription across viewers of the same game.
  const convex = (client ??= new ConvexClient(env.VITE_CONVEX_URL, { logger: false }))
  const encoder = new TextEncoder()
  let stop: () => void
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false
      function send(message: string) {
        if (!closed) controller.enqueue(encoder.encode(message + '\n\n'))
      }
      function finish() {
        if (closed) return
        controller.close()
        stop()
      }
      const heartbeat = setInterval(() => {
        if (!convex.connectionState().isWebSocketConnected) return finish()
        send('event: heartbeat\ndata: ok')
      }, 10000)
      const disconnect = convex.subscribeToConnectionState((state) => {
        if (state.hasEverConnected && !state.isWebSocketConnected) finish()
      })
      const unsubscribe = convex.onUpdate(
        api.games.get,
        { code, serverKey: env.SERVER_KEY },
        (game) => {
          const result = liveGameSchema.nullable().safeParse(game)
          if (!result.success) return finish()
          send('data: ' + JSON.stringify(result.data))
          if (!game) finish()
        },
        finish,
      )
      stop = () => {
        if (closed) return
        closed = true
        clearInterval(heartbeat)
        signal.removeEventListener('abort', finish)
        disconnect()
        unsubscribe()
      }
      if (signal.aborted) return finish()
      signal.addEventListener('abort', finish, { once: true })
      send(': connected')
    },
    cancel() {
      stop()
    },
  })
  return new Response(body, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'private, no-store, no-transform',
      'X-Accel-Buffering': 'no',
    },
  })
}

import { createFileRoute } from '@tanstack/react-router'
import { gameCodeSchema } from './game'
import { streamGame } from './stream-game.server'

export const Route = createFileRoute('/games/$code/live')({
  server: {
    handlers: {
      GET: ({ params, request }) => {
        const code = gameCodeSchema.safeParse(params.code)
        if (!code.success) return new Response(null, { status: 400 })
        return streamGame(code.data, request.signal)
      },
    },
  },
})

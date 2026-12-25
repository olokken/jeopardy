import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { api } from '../../../convex/_generated/api'
import { convex } from '@/lib/convex.server'
import type { Result } from '@/lib/result'
import { gameCodeSchema, newQuestionSchema, type Game } from './game'

export const createGame = createServerFn({ method: 'POST' }).handler(
  async () => await convex.mutation(api.games.create, {}),
)

export const getGame = createServerFn({ method: 'GET' })
  .validator(z.object({ code: z.string() }))
  .handler(async ({ data }): Promise<Game | null> => {
    const code = gameCodeSchema.safeParse(data.code)
    if (!code.success) return null

    return await convex.query(api.games.get, { code: code.data })
  })

export const addQuestion = createServerFn({ method: 'POST' })
  .validator(newQuestionSchema.extend({ code: gameCodeSchema }))
  .handler(async ({ data }): Promise<Result<{ id: string }, 'game-not-found'>> => {
    const id = await convex.mutation(api.games.addQuestion, data)
    return id ? { success: true, data: { id } } : { success: false, error: 'game-not-found' }
  })

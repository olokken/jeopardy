import { createServerFn } from '@tanstack/react-start'
import { setResponseHeader } from '@tanstack/react-start/server'
import { z } from 'zod'
import { ADMIN_PAGE_SIZE } from '../../../convex/rules'
import { getGame } from '../game/game.functions'
import { api } from '../../../convex/_generated/api'
import { env } from '@/env/server'
import { convex } from '@/lib/convex.server'
import { gameCodeSchema, type Game } from '../game/game'
import { hasAccess, login, logout, requireAdmin } from './access.server'

export interface Summary {
  code: string
  createdAt: number
  teams: string[]
  categories: string[]
  capacity: number
  filled: number
  used: number
}
export const loadAdmin = createServerFn({ method: 'GET' }).handler(async () => {
  setResponseHeader('Cache-Control', 'private, no-store')
  if (!hasAccess()) return null
  const games: Summary[] = []
  let cursor: string | null = null
  do {
    const batch: { page: Summary[]; cursor: string | null } = await convex.query(
      api.games.directory,
      { serverKey: env.SERVER_KEY, cursor },
    )
    games.push(...batch.page)
    cursor = batch.cursor
  } while (cursor)
  return games
})
export const signIn = createServerFn({ method: 'POST' })
  .validator(z.string().min(1).max(4096))
  .handler(async ({ data }) => login(data))
export const signOut = createServerFn({ method: 'POST' }).handler(() => {
  logout()
})
export const inspectGame = createServerFn({ method: 'POST' })
  .validator(gameCodeSchema)
  .handler(async ({ data }): Promise<Game | null> => {
    requireAdmin()
    return getGame({ data: { code: data } })
  })
export const duplicateGame = createServerFn({ method: 'POST' })
  .validator(gameCodeSchema)
  .handler(async ({ data }): Promise<Summary> => {
    requireAdmin()
    return convex.mutation(api.games.duplicate, { serverKey: env.SERVER_KEY, code: data })
  })
export const deleteGames = createServerFn({ method: 'POST' })
  .validator(
    z
      .array(z.object({ code: gameCodeSchema, createdAt: z.number() }))
      .min(1)
      .max(ADMIN_PAGE_SIZE),
  )
  .handler(async ({ data }) => {
    requireAdmin()
    return convex.mutation(api.games.remove, { serverKey: env.SERVER_KEY, targets: data })
  })

import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { api } from '../../../convex/_generated/api'
import { nameSchema, questionTextSchema, scoreSchema } from '../../../convex/rules'
import { env } from '@/env/server'
import { convex } from '@/lib/convex.server'
import { gameCodeSchema, type Game } from './game'

const gameSchema = z.object({ code: gameCodeSchema })
const categorySchema = gameSchema.extend({ categoryId: z.string() })
const cellSchema = categorySchema.extend({ row: z.int().min(0) })
const teamSchema = gameSchema.extend({ teamId: z.string() })

export const createGame = createServerFn({ method: 'POST' }).handler(
  async () => await convex.mutation(api.games.create, { serverKey: env.SERVER_KEY }),
)

export const getGame = createServerFn({ method: 'GET' })
  .validator(z.object({ code: z.string() }))
  .handler(async ({ data }): Promise<Game | null> => {
    const code = gameCodeSchema.safeParse(data.code)
    if (!code.success) return null

    return await convex.query(api.games.get, { serverKey: env.SERVER_KEY, code: code.data })
  })

export const resetGame = createServerFn({ method: 'POST' })
  .validator(gameSchema)
  .handler(
    async ({ data }) =>
      await convex.mutation(api.games.reset, { ...data, serverKey: env.SERVER_KEY }),
  )

export const addCategory = createServerFn({ method: 'POST' })
  .validator(gameSchema)
  .handler(
    async ({ data }) =>
      await convex.mutation(api.board.addCategory, { ...data, serverKey: env.SERVER_KEY }),
  )

export const renameCategory = createServerFn({ method: 'POST' })
  .validator(categorySchema.extend({ name: nameSchema }))
  .handler(
    async ({ data }) =>
      await convex.mutation(api.board.renameCategory, { ...data, serverKey: env.SERVER_KEY }),
  )

export const deleteCategory = createServerFn({ method: 'POST' })
  .validator(categorySchema)
  .handler(
    async ({ data }) =>
      await convex.mutation(api.board.deleteCategory, { ...data, serverKey: env.SERVER_KEY }),
  )

export const addRow = createServerFn({ method: 'POST' })
  .validator(gameSchema)
  .handler(
    async ({ data }) =>
      await convex.mutation(api.board.addRow, { ...data, serverKey: env.SERVER_KEY }),
  )

export const deleteRow = createServerFn({ method: 'POST' })
  .validator(gameSchema.extend({ row: z.int().min(0) }))
  .handler(
    async ({ data }) =>
      await convex.mutation(api.board.deleteRow, { ...data, serverKey: env.SERVER_KEY }),
  )

export const saveQuestion = createServerFn({ method: 'POST' })
  .validator(cellSchema.extend(questionTextSchema.shape))
  .handler(
    async ({ data }) =>
      await convex.mutation(api.board.saveQuestion, { ...data, serverKey: env.SERVER_KEY }),
  )

export const clearQuestion = createServerFn({ method: 'POST' })
  .validator(cellSchema)
  .handler(
    async ({ data }) =>
      await convex.mutation(api.board.clearQuestion, { ...data, serverKey: env.SERVER_KEY }),
  )

export const setQuestionUsed = createServerFn({ method: 'POST' })
  .validator(cellSchema.extend({ isUsed: z.boolean() }))
  .handler(
    async ({ data }) =>
      await convex.mutation(api.board.setQuestionUsed, { ...data, serverKey: env.SERVER_KEY }),
  )

export const addTeam = createServerFn({ method: 'POST' })
  .validator(gameSchema)
  .handler(
    async ({ data }) =>
      await convex.mutation(api.teams.addTeam, { ...data, serverKey: env.SERVER_KEY }),
  )

export const renameTeam = createServerFn({ method: 'POST' })
  .validator(teamSchema.extend({ name: nameSchema }))
  .handler(
    async ({ data }) =>
      await convex.mutation(api.teams.renameTeam, { ...data, serverKey: env.SERVER_KEY }),
  )

export const deleteTeam = createServerFn({ method: 'POST' })
  .validator(teamSchema)
  .handler(
    async ({ data }) =>
      await convex.mutation(api.teams.deleteTeam, { ...data, serverKey: env.SERVER_KEY }),
  )

export const changeScore = createServerFn({ method: 'POST' })
  .validator(teamSchema.extend({ amount: scoreSchema }))
  .handler(
    async ({ data }) =>
      await convex.mutation(api.teams.changeScore, { ...data, serverKey: env.SERVER_KEY }),
  )

export const setScore = createServerFn({ method: 'POST' })
  .validator(teamSchema.extend({ score: scoreSchema }))
  .handler(
    async ({ data }) =>
      await convex.mutation(api.teams.setScore, { ...data, serverKey: env.SERVER_KEY }),
  )

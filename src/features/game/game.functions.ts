import { readQuestionImage } from './image-upload.server'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { IMAGE_MAX_BYTES } from '../../../convex/image'
import { api } from '../../../convex/_generated/api'
import { nameSchema, questionFieldsSchema, scoreSchema } from '../../../convex/rules'
import { env } from '@/env/server'
import { convex } from '@/lib/convex.server'
import { gameCodeSchema, liveGameSchema, cellSchema as positionSchema, type Game } from './game'

const gameSchema = z.object({ code: gameCodeSchema })
const editSchema = gameSchema.extend({ version: z.int().min(0) })
const categorySchema = editSchema.extend({ categoryId: z.string() })
const cellSchema = categorySchema.extend({ row: z.int().min(0) })
const playCellSchema = cellSchema.omit({ version: true })
const teamSchema = gameSchema.extend({ teamId: z.string() })
const editTeamSchema = teamSchema.extend({ version: editSchema.shape.version })

export const createGame = createServerFn({ method: 'POST' }).handler(
  async () => await convex.mutation(api.games.create, { serverKey: env.SERVER_KEY }),
)

export const getGame = createServerFn({ method: 'GET' })
  .validator(z.object({ code: z.string() }))
  .handler(async ({ data }): Promise<Game | null> => {
    const code = gameCodeSchema.safeParse(data.code)
    if (!code.success) return null

    const game = await convex.query(api.games.get, { serverKey: env.SERVER_KEY, code: code.data })
    return game && liveGameSchema.parse(game)
  })

export const playGame = createServerFn({ method: 'POST' })
  .validator(
    gameSchema.extend({
      action: z.discriminatedUnion('type', [
        positionSchema.extend({ type: z.literal('open'), id: z.string() }),
        z.object({ type: z.literal('reveal'), id: z.string() }),
        z.object({ type: z.literal('close'), id: z.string() }),
        z.object({ type: z.literal('end') }),
        z.object({ type: z.literal('resume') }),
      ]),
    }),
  )
  .handler(
    async ({ data }) =>
      await convex.mutation(api.games.play, { ...data, serverKey: env.SERVER_KEY }),
  )

export const setAscendingOrder = createServerFn({ method: 'POST' })
  .validator(editSchema.extend({ requiresAscendingOrder: z.boolean() }))
  .handler(
    async ({ data }) =>
      await convex.mutation(api.games.setAscendingOrder, { ...data, serverKey: env.SERVER_KEY }),
  )

export const resetGame = createServerFn({ method: 'POST' })
  .validator(editSchema)
  .handler(
    async ({ data }) =>
      await convex.mutation(api.games.reset, { ...data, serverKey: env.SERVER_KEY }),
  )

export const addCategory = createServerFn({ method: 'POST' })
  .validator(editSchema.extend({ categoryId: z.uuid() }))
  .handler(
    async ({ data }) =>
      await convex.mutation(api.board.addCategory, { ...data, serverKey: env.SERVER_KEY }),
  )

export const moveCategory = createServerFn({ method: 'POST' })
  .validator(categorySchema.extend({ toIndex: z.int().min(0) }))
  .handler(
    async ({ data }) =>
      await convex.mutation(api.board.moveCategory, { ...data, serverKey: env.SERVER_KEY }),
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
  .validator(editSchema)
  .handler(
    async ({ data }) =>
      await convex.mutation(api.board.addRow, { ...data, serverKey: env.SERVER_KEY }),
  )

export const deleteRow = createServerFn({ method: 'POST' })
  .validator(editSchema.extend({ row: z.int().min(0) }))
  .handler(
    async ({ data }) =>
      await convex.mutation(api.board.deleteRow, { ...data, serverKey: env.SERVER_KEY }),
  )

export const getQuestionImage = createServerFn({ method: 'POST' })
  .validator(playCellSchema.extend({ revision: z.string() }))
  .handler(async ({ data }) => {
    const image = await convex.mutation(api.board.getImage, { ...data, serverKey: env.SERVER_KEY })
    if (!image) return new Response(null, { status: 409 })
    return new Response(image.bytes, {
      headers: { 'Content-Type': image.type, 'Cache-Control': 'private, no-store' },
    })
  })

const questionInputSchema = cellSchema.extend(questionFieldsSchema.shape)

export const saveQuestion = createServerFn({ method: 'POST' })
  .validator(
    questionInputSchema.extend({ image: z.null().optional(), answerImage: z.null().optional() }),
  )
  .handler(
    async ({ data: { image, answerImage, ...data } }) =>
      await convex.mutation(api.board.saveQuestion, {
        ...data,
        ...(answerImage === null ? { answerImage } : {}),
        ...(image === null ? { image } : {}),
        serverKey: env.SERVER_KEY,
      }),
  )

const imageChangeSchema = z.union([z.file().max(IMAGE_MAX_BYTES), z.literal('remove')]).optional()

export const uploadQuestion = createServerFn({ method: 'POST' })
  .validator(z.instanceof(FormData))
  .handler(async ({ data }) => {
    const { image, answerImage, trackId, ...fields } = questionInputSchema
      .extend({
        trackId: z.string().optional(),
        row: z.coerce.number().int().min(0),
        version: z.coerce.number().int().min(0),
        image: imageChangeSchema,
        answerImage: imageChangeSchema,
      })
      .parse(Object.fromEntries(data))
    const [clue, answer] = await Promise.all([
      image && image !== 'remove' ? readQuestionImage(image) : null,
      answerImage && answerImage !== 'remove' ? readQuestionImage(answerImage) : null,
    ])
    return await convex.mutation(api.board.saveQuestion, {
      ...fields,
      ...(trackId !== undefined && { song: { trackId } }),
      serverKey: env.SERVER_KEY,
      ...(image && { image: clue }),
      ...(answerImage && { answerImage: answer }),
    })
  })

export const moveQuestion = createServerFn({ method: 'POST' })
  .validator(cellSchema.extend({ toRow: z.int().min(0) }))
  .handler(
    async ({ data }) =>
      await convex.mutation(api.board.moveQuestion, { ...data, serverKey: env.SERVER_KEY }),
  )

export const clearQuestion = createServerFn({ method: 'POST' })
  .validator(cellSchema)
  .handler(
    async ({ data }) =>
      await convex.mutation(api.board.clearQuestion, { ...data, serverKey: env.SERVER_KEY }),
  )

export const setQuestionUsed = createServerFn({ method: 'POST' })
  .validator(playCellSchema.extend({ id: z.string(), isUsed: z.boolean() }))
  .handler(
    async ({ data }) =>
      await convex.mutation(api.board.setQuestionUsed, { ...data, serverKey: env.SERVER_KEY }),
  )

export const addTeam = createServerFn({ method: 'POST' })
  .validator(editSchema)
  .handler(
    async ({ data }) =>
      await convex.mutation(api.teams.addTeam, { ...data, serverKey: env.SERVER_KEY }),
  )

export const renameTeam = createServerFn({ method: 'POST' })
  .validator(editTeamSchema.extend({ name: nameSchema }))
  .handler(
    async ({ data }) =>
      await convex.mutation(api.teams.renameTeam, { ...data, serverKey: env.SERVER_KEY }),
  )

export const deleteTeam = createServerFn({ method: 'POST' })
  .validator(editTeamSchema)
  .handler(
    async ({ data }) =>
      await convex.mutation(api.teams.deleteTeam, { ...data, serverKey: env.SERVER_KEY }),
  )

export const changeScore = createServerFn({ method: 'POST' })
  .validator(teamSchema.extend({ id: z.string(), amount: scoreSchema }))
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

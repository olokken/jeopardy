import { z } from 'zod'
import { questionFieldsSchema } from '../../../convex/rules'

export const gameCodeSchema = z.string().trim().toUpperCase().length(6)

const imageSizeSchema = z.object({ width: z.number(), height: z.number() })
const questionSchema = questionFieldsSchema.extend({
  isUsed: z.boolean(),
  answerImageSize: imageSizeSchema.exactOptional(),
  answerImageRevision: z.string().exactOptional(),
  imageSize: imageSizeSchema.exactOptional(),
  imageRevision: z.string().exactOptional(),
})
const categorySchema = z.object({
  id: z.string(),
  name: z.string(),
  questions: z.array(questionSchema.nullable()),
})
const teamSchema = z.object({ id: z.string(), name: z.string(), score: z.number() })
export const cellSchema = z.object({ categoryId: z.string(), row: z.int().min(0) })
export const liveGameSchema = z.object({
  requiresAscendingOrder: z.boolean().exactOptional(),
  code: gameCodeSchema,
  version: z.int().exactOptional(),
  rowCount: z.int(),
  categories: z.array(categorySchema),
  teams: z.array(teamSchema),
  play: z
    .union([
      z.object({ type: z.literal('ranking') }),
      cellSchema.extend({ type: z.literal('question'), id: z.string(), revealed: z.boolean() }),
    ])
    .exactOptional(),
})
export type ImageSize = z.infer<typeof imageSizeSchema>
export type Question = z.infer<typeof questionSchema>
export type Category = z.infer<typeof categorySchema>
export type Team = z.infer<typeof teamSchema>
export type Game = z.infer<typeof liveGameSchema>
export type Cell = z.infer<typeof cellSchema>

export function getPoints(row: number) {
  return (row + 1) * 100
}

export function getRows({ rowCount }: Game) {
  return Array.from({ length: rowCount }, (_, row) => row)
}

export function findTeam({ teams }: Game, teamId: string) {
  return teams.find(({ id }) => id === teamId)
}

export function findCategory({ categories }: Game, categoryId: string) {
  return categories.find(({ id }) => id === categoryId)
}

export function findQuestion(game: Game, { categoryId, row }: Cell) {
  return findCategory(game, categoryId)?.questions[row] ?? null
}

export function countQuestions({ categories }: Game) {
  return categories.flatMap(({ questions }) => questions).filter((question) => question !== null)
    .length
}

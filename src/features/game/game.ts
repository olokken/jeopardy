import { z } from 'zod'
import type { questionFieldsSchema } from '../../../convex/rules'

export const gameCodeSchema = z.string().trim().toUpperCase().length(6)

export interface ImageSize {
  width: number
  height: number
}

export type Question = z.infer<typeof questionFieldsSchema> & {
  isUsed: boolean
  imageSize?: ImageSize
  imageRevision?: string
}

export interface Category {
  id: string
  name: string
  questions: (Question | null)[]
}

export interface Team {
  id: string
  name: string
  score: number
}

export interface Game {
  code: string
  rowCount: number
  categories: Category[]
  teams: Team[]
}

export interface Cell {
  categoryId: string
  row: number
}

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

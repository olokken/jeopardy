import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'

const question = v.object({
  question: v.string(),
  answer: v.string(),
  isUsed: v.boolean(),
})

export const gameFields = {
  code: v.string(),
  categories: v.array(
    v.object({
      id: v.string(),
      name: v.string(),
      questions: v.array(v.union(question, v.null())),
    }),
  ),
  teams: v.array(v.object({ id: v.string(), name: v.string(), score: v.number() })),
}

export default defineSchema({
  adminAttempts: defineTable({ failures: v.number(), until: v.number() }),
  games: defineTable(gameFields).index('by_code', ['code']),
})

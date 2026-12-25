import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'

export default defineSchema({
  games: defineTable({
    code: v.string(),
  }).index('by_code', ['code']),
  questions: defineTable({
    gameId: v.id('games'),
    question: v.string(),
    answer: v.string(),
  }).index('by_game', ['gameId']),
})

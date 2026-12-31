import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'

export const songValidator = v.optional(
  v.object({
    trackId: v.string(),
    // Earlier song questions may still have timestamps until their next edit.
    start: v.optional(v.string()),
    end: v.optional(v.string()),
  }),
)

export const imageSizeValidator = v.object({ width: v.number(), height: v.number() })

const question = v.object({
  song: songValidator,
  question: v.string(),
  answer: v.string(),
  answerImageSize: v.optional(imageSizeValidator),
  answerImageRevision: v.optional(v.string()),
  answerImageId: v.optional(v.id('_storage')),
  imageSize: v.optional(imageSizeValidator),
  imageRevision: v.optional(v.string()),
  imageId: v.optional(v.id('_storage')),
  isUsed: v.boolean(),
})

export const gameFields = {
  requiresAscendingOrder: v.optional(v.boolean()),
  version: v.optional(v.number()),
  play: v.optional(
    v.union(
      v.object({ type: v.literal('ranking') }),
      v.object({
        type: v.literal('question'),
        id: v.string(),
        categoryId: v.string(),
        row: v.number(),
        revealed: v.boolean(),
      }),
    ),
  ),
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
  sharedImages: defineTable({ imageId: v.id('_storage'), references: v.number() }).index(
    'by_image',
    ['imageId'],
  ),
  adminAttempts: defineTable({ failures: v.number(), until: v.number() }),
  games: defineTable(gameFields).index('by_code', ['code']),
})

import { v } from 'convex/values'
import { mutation, query, type QueryCtx } from './_generated/server'

// Leaves out characters that are easy to confuse when read aloud or typed: 0/O and 1/I/L.
const CODE_CHARACTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
const CODE_LENGTH = 6

function generateCode() {
  return Array.from({ length: CODE_LENGTH }, () =>
    CODE_CHARACTERS.charAt(Math.floor(Math.random() * CODE_CHARACTERS.length)),
  ).join('')
}

async function findGame(ctx: QueryCtx, code: string) {
  return await ctx.db
    .query('games')
    .withIndex('by_code', (q) => q.eq('code', code))
    .unique()
}

export const create = mutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    let code = generateCode()
    while (await findGame(ctx, code)) {
      code = generateCode()
    }
    await ctx.db.insert('games', { code })
    return code
  },
})

export const get = query({
  args: { code: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      code: v.string(),
      questions: v.array(
        v.object({ id: v.id('questions'), question: v.string(), answer: v.string() }),
      ),
    }),
  ),
  handler: async (ctx, { code }) => {
    const game = await findGame(ctx, code)
    if (!game) return null

    const questions = await ctx.db
      .query('questions')
      .withIndex('by_game', (q) => q.eq('gameId', game._id))
      .collect()

    return {
      code: game.code,
      questions: questions.map(({ _id, question, answer }) => ({ id: _id, question, answer })),
    }
  },
})

export const addQuestion = mutation({
  args: { code: v.string(), question: v.string(), answer: v.string() },
  returns: v.union(v.null(), v.id('questions')),
  handler: async (ctx, { code, question, answer }) => {
    const game = await findGame(ctx, code)
    if (!game) return null

    return await ctx.db.insert('questions', { gameId: game._id, question, answer })
  },
})

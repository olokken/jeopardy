import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { checkServerKey, findGame, gameArgs, requireGame, serverArgs } from './access'
import { getRowCount } from './board'
import { gameFields } from './schema'

// Leaves out characters that are easy to confuse when read aloud or typed: 0/O and 1/I/L.
const CODE_CHARACTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
const CODE_LENGTH = 6
const NEW_BOARD_SIZE = 5
const NEW_TEAM_COUNT = 2

function generateCode() {
  return Array.from({ length: CODE_LENGTH }, () =>
    CODE_CHARACTERS.charAt(Math.floor(Math.random() * CODE_CHARACTERS.length)),
  ).join('')
}

export const create = mutation({
  args: serverArgs,
  returns: v.string(),
  handler: async (ctx, { serverKey }) => {
    checkServerKey(serverKey)
    let code = generateCode()
    while (await findGame(ctx, code)) {
      code = generateCode()
    }
    await ctx.db.insert('games', {
      code,
      categories: Array.from({ length: NEW_BOARD_SIZE }, (_, index) => ({
        id: crypto.randomUUID(),
        name: `Category ${index + 1}`,
        questions: Array.from({ length: NEW_BOARD_SIZE }, () => null),
      })),
      teams: Array.from({ length: NEW_TEAM_COUNT }, (_, index) => ({
        id: crypto.randomUUID(),
        name: `Team ${index + 1}`,
        score: 0,
      })),
    })
    return code
  },
})

export const get = query({
  args: gameArgs,
  returns: v.union(v.null(), v.object({ ...gameFields, rowCount: v.number() })),
  handler: async (ctx, { serverKey, code }) => {
    checkServerKey(serverKey)
    const game = await findGame(ctx, code)
    if (!game) return null

    const { categories, teams } = game
    return { code, categories, teams, rowCount: getRowCount(categories) }
  },
})

export const reset = mutation({
  args: gameArgs,
  returns: v.null(),
  handler: async (ctx, args) => {
    const game = await requireGame(ctx, args)
    await ctx.db.patch('games', game._id, {
      categories: game.categories.map((category) => ({
        ...category,
        questions: category.questions.map((question) => question && { ...question, isUsed: false }),
      })),
      teams: game.teams.map((team) => ({ ...team, score: 0 })),
    })
    return null
  },
})

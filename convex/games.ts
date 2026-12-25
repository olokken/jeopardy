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

const identity = { code: v.string(), createdAt: v.number() }

export const directory = query({
  args: { ...serverArgs, cursor: v.union(v.null(), v.string()) },
  returns: v.object({
    cursor: v.union(v.null(), v.string()),
    page: v.array(
      v.object({
        ...identity,
        teams: v.array(v.string()),
        categories: v.array(v.string()),
        capacity: v.number(),
        filled: v.number(),
        used: v.number(),
      }),
    ),
  }),
  handler: async (ctx, { serverKey, cursor }) => {
    checkServerKey(serverKey)
    const batch = await ctx.db
      .query('games')
      .order('desc')
      .paginate({ cursor, numItems: 100, maximumBytesRead: 4_000_000 })
    return {
      cursor: batch.isDone ? null : batch.continueCursor,
      page: batch.page.map((game) => {
        const cells = game.categories.flatMap((category) => category.questions)
        return {
          code: game.code,
          createdAt: game._creationTime,
          teams: game.teams.map((team) => team.name),
          categories: game.categories.map((category) => category.name),
          capacity: cells.length,
          filled: cells.filter(Boolean).length,
          used: cells.filter((cell) => cell?.isUsed).length,
        }
      }),
    }
  },
})

export const remove = mutation({
  args: { ...serverArgs, targets: v.array(v.object(identity)) },
  returns: v.null(),
  handler: async (ctx, { serverKey, targets }) => {
    checkServerKey(serverKey)
    if (targets.length > 20) throw new Error('Select at most one page')
    for (const target of targets) {
      const game = await findGame(ctx, target.code)
      if (game?._creationTime === target.createdAt) await ctx.db.delete('games', game._id)
    }
    return null
  },
})

export const allowLogin = mutation({
  args: { ...serverArgs, failed: v.boolean() },
  returns: v.boolean(),
  handler: async (ctx, { serverKey, failed }) => {
    checkServerKey(serverKey)
    const attempts = await ctx.db.query('adminAttempts').unique()
    const now = Date.now()
    if (attempts && attempts.until > now) {
      if (attempts.failures >= 5) return false
      if (failed)
        await ctx.db.patch('adminAttempts', attempts._id, { failures: attempts.failures + 1 })
      else await ctx.db.delete('adminAttempts', attempts._id)
    } else if (failed) {
      const window = { failures: 1, until: now + 60_000 }
      if (attempts) await ctx.db.replace('adminAttempts', attempts._id, window)
      else await ctx.db.insert('adminAttempts', window)
    }
    return true
  },
})

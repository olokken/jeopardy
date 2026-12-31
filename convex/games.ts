import { v } from 'convex/values'
import { mutation, query, type MutationCtx } from './_generated/server'
import type { Doc } from './_generated/dataModel'
import { checkServerKey, findGame, gameArgs, patchGame, requireGame, serverArgs } from './access'
import { ADMIN_PAGE_SIZE, isQuestionLocked } from './rules'
import { deleteImages, getRowCount, retainImage } from './board'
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

async function insertGame(
  ctx: MutationCtx,
  categories: Doc<'games'>['categories'],
  requiresAscendingOrder = false,
) {
  let code = generateCode()
  while (await findGame(ctx, code)) code = generateCode()
  const id = await ctx.db.insert('games', {
    code,
    categories,
    requiresAscendingOrder,
    teams: Array.from({ length: NEW_TEAM_COUNT }, (_, index) => ({
      id: crypto.randomUUID(),
      name: `Team ${index + 1}`,
      score: 0,
    })),
  })
  return { id, code }
}

export const create = mutation({
  args: serverArgs,
  returns: v.string(),
  handler: async (ctx, { serverKey }) => {
    checkServerKey(serverKey)
    const categories = Array.from({ length: NEW_BOARD_SIZE }, (_, index) => ({
      id: crypto.randomUUID(),
      name: `Category ${index + 1}`,
      questions: Array.from({ length: NEW_BOARD_SIZE }, () => null),
    }))
    const { code } = await insertGame(ctx, categories)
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
    return {
      code,
      categories,
      teams,
      ...(game.play && { play: game.play }),
      version: game.version ?? 0,
      requiresAscendingOrder: game.requiresAscendingOrder ?? false,
      rowCount: getRowCount(categories),
    }
  },
})

export const setAscendingOrder = mutation({
  args: { ...gameArgs, requiresAscendingOrder: v.boolean() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const game = await requireGame(ctx, args)
    await patchGame(ctx, game, { requiresAscendingOrder: args.requiresAscendingOrder })
    return null
  },
})

function unplayedBoard(game: Doc<'games'>) {
  return game.categories.map((category) => ({
    ...category,
    questions: category.questions.map((question) => question && { ...question, isUsed: false }),
  }))
}

export const reset = mutation({
  args: gameArgs,
  returns: v.null(),
  handler: async (ctx, args) => {
    const game = await requireGame(ctx, args)
    await patchGame(ctx, game, {
      play: undefined,
      categories: unplayedBoard(game),
      teams: game.teams.map((team) => ({ ...team, score: 0 })),
    })
    return null
  },
})

const identity = { code: v.string(), createdAt: v.number() }

const summary = v.object({
  ...identity,
  teams: v.array(v.string()),
  categories: v.array(v.string()),
  capacity: v.number(),
  filled: v.number(),
  used: v.number(),
})

function summarize(game: Doc<'games'>) {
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
}

export const duplicate = mutation({
  args: gameArgs,
  returns: summary,
  handler: async (ctx, args) => {
    const source = await requireGame(ctx, args)
    const images = source.categories.flatMap((category) =>
      category.questions.flatMap((question) => [question?.imageId, question?.answerImageId]),
    )
    await Promise.all(images.filter((id) => id !== undefined).map((id) => retainImage(ctx, id)))
    const { id } = await insertGame(ctx, unplayedBoard(source), source.requiresAscendingOrder)
    const copy = await ctx.db.get('games', id)
    if (!copy) throw new Error('Game unavailable')
    return summarize(copy)
  },
})

export const directory = query({
  args: { ...serverArgs, cursor: v.union(v.null(), v.string()) },
  returns: v.object({
    cursor: v.union(v.null(), v.string()),
    page: v.array(summary),
  }),
  handler: async (ctx, { serverKey, cursor }) => {
    checkServerKey(serverKey)
    const batch = await ctx.db
      .query('games')
      .order('desc')
      .paginate({ cursor, numItems: 100, maximumBytesRead: 4_000_000 })
    return {
      cursor: batch.isDone ? null : batch.continueCursor,
      page: batch.page.map(summarize),
    }
  },
})

export const remove = mutation({
  args: { ...serverArgs, targets: v.array(v.object(identity)) },
  returns: v.null(),
  handler: async (ctx, { serverKey, targets }) => {
    checkServerKey(serverKey)
    if (targets.length > ADMIN_PAGE_SIZE) throw new Error('Select at most one page')
    for (const target of targets) {
      const game = await findGame(ctx, target.code)
      if (game?._creationTime !== target.createdAt) continue
      await deleteImages(
        ctx,
        game.categories.flatMap((category) => category.questions),
      )
      await ctx.db.delete('games', game._id)
    }
    return null
  },
})

export const play = mutation({
  args: {
    ...gameArgs,
    action: v.union(
      v.object({
        type: v.literal('open'),
        categoryId: v.string(),
        row: v.number(),
        id: v.string(),
      }),
      v.object({ type: v.literal('reveal'), id: v.string() }),
      v.object({ type: v.literal('close'), id: v.string() }),
      v.object({ type: v.literal('end') }),
      v.object({ type: v.literal('resume') }),
    ),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const game = await requireGame(ctx, args)
    const { action } = args
    const { play } = game
    switch (action.type) {
      case 'open': {
        const { categoryId, row, id } = action
        const questions = game.categories.find((category) => category.id === categoryId)?.questions
        if (!questions?.[row]) return null
        if (game.requiresAscendingOrder && isQuestionLocked(questions, row)) return null
        await patchGame(ctx, game, {
          play: { type: 'question', categoryId, row, id, revealed: false },
        })
        break
      }
      case 'end':
        await patchGame(ctx, game, { play: { type: 'ranking' } })
        break
      case 'resume':
        if (play?.type === 'ranking') await patchGame(ctx, game, { play: undefined })
        break
      case 'reveal':
      case 'close':
        if (play?.type === 'question' && play.id === action.id)
          await patchGame(ctx, game, {
            play: action.type === 'close' ? undefined : { ...play, revealed: true },
          })
        break
    }
    return null
  },
})

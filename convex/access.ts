import type { Doc } from './_generated/dataModel'
import { v } from 'convex/values'
import { env, mutation, type MutationCtx, type QueryCtx } from './_generated/server'

export const serverArgs = { serverKey: v.string() }
export const gameArgs = { ...serverArgs, code: v.string(), version: v.optional(v.number()) }

export function checkServerKey(serverKey: string) {
  if (serverKey !== env.SERVER_KEY) throw new Error('Wrong server key')
}

export async function findGame(ctx: QueryCtx, code: string) {
  return await ctx.db
    .query('games')
    .withIndex('by_code', (q) => q.eq('code', code))
    .unique()
}

export async function requireGame(
  ctx: QueryCtx,
  { serverKey, code, version }: { serverKey: string; code: string; version?: number },
) {
  checkServerKey(serverKey)
  const game = await findGame(ctx, code)
  if (!game) throw new Error('No game has this code')
  if (version !== undefined && version !== (game.version ?? 0)) throw new Error('Game changed')
  return game
}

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

export async function patchGame(
  ctx: MutationCtx,
  game: Doc<'games'>,
  fields: Partial<Pick<Doc<'games'>, 'categories' | 'teams' | 'requiresAscendingOrder'>> & {
    play?: Doc<'games'>['play']
  },
) {
  await ctx.db.patch('games', game._id, { ...fields, version: (game.version ?? 0) + 1 })
}

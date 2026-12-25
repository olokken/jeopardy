import { v } from 'convex/values'
import { env, type QueryCtx } from './_generated/server'

export const serverArgs = { serverKey: v.string() }
export const gameArgs = { ...serverArgs, code: v.string() }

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
  { serverKey, code }: { serverKey: string; code: string },
) {
  checkServerKey(serverKey)
  const game = await findGame(ctx, code)
  if (!game) throw new Error('No game has this code')
  return game
}

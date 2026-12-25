import { v } from 'convex/values'
import type { Doc } from './_generated/dataModel'
import { mutation } from './_generated/server'
import { gameArgs, patchGame, requireGame } from './access'
import { TEAM_LIMITS, nameSchema, scoreSchema } from './rules'

type Team = Doc<'games'>['teams'][number]

const teamArgs = { ...gameArgs, teamId: v.string() }

function updateTeam(teams: Team[], teamId: string, update: (team: Team) => Team) {
  if (!teams.some(({ id }) => id === teamId)) throw new Error('No such team')
  return teams.map((team) => (team.id === teamId ? update(team) : team))
}

export const addTeam = mutation({
  args: gameArgs,
  returns: v.null(),
  handler: async (ctx, args) => {
    const game = await requireGame(ctx, args)
    const { teams } = game
    if (teams.length >= TEAM_LIMITS.max) throw new Error('Too many teams')

    const team = { id: crypto.randomUUID(), name: `Team ${teams.length + 1}`, score: 0 }
    await patchGame(ctx, game, { teams: [...teams, team] })
    return null
  },
})

export const renameTeam = mutation({
  args: { ...teamArgs, name: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const game = await requireGame(ctx, args)
    const { teams } = game
    const name = nameSchema.parse(args.name)
    await patchGame(ctx, game, {
      teams: updateTeam(teams, args.teamId, (team) => ({ ...team, name })),
    })
    return null
  },
})

export const deleteTeam = mutation({
  args: teamArgs,
  returns: v.null(),
  handler: async (ctx, args) => {
    const game = await requireGame(ctx, args)
    const { teams } = game
    if (teams.length <= TEAM_LIMITS.min) throw new Error('Too few teams')

    await patchGame(ctx, game, { teams: teams.filter(({ id }) => id !== args.teamId) })
    return null
  },
})

export const changeScore = mutation({
  args: { ...teamArgs, id: v.optional(v.string()), amount: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const game = await requireGame(ctx, args)
    const { teams } = game
    if (args.id !== undefined && (game.play?.type !== 'question' || game.play.id !== args.id))
      return null
    await patchGame(ctx, game, {
      teams: updateTeam(teams, args.teamId, (team) => ({
        ...team,
        score: scoreSchema.parse(team.score + args.amount),
      })),
    })
    return null
  },
})

export const setScore = mutation({
  args: { ...teamArgs, score: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const game = await requireGame(ctx, args)
    const { teams } = game
    const score = scoreSchema.parse(args.score)
    await patchGame(ctx, game, {
      teams: updateTeam(teams, args.teamId, (team) => ({ ...team, score })),
    })
    return null
  },
})

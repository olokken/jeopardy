import type { Team } from '@/features/game/game'

export function rankTeams(teams: Team[]) {
  return teams
    .map((team) => ({ ...team, place: 1 + teams.filter(({ score }) => score > team.score).length }))
    .sort((a, b) => a.place - b.place)
}

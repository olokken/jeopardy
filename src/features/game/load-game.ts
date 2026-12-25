import { notFound } from '@tanstack/react-router'
import { getGame } from './game.functions'

export async function loadGame(code: string) {
  const game = await getGame({ data: { code } })
  if (!game) throw notFound()
  return game
}

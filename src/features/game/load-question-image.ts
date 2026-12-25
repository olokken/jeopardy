import type { Cell } from './game'
import { getQuestionImage } from './game.functions'

export async function loadQuestionImage(code: string, cell: Cell) {
  const response = await getQuestionImage({ data: { code, ...cell } })
  if (!response.ok) throw new Error('Image unavailable')
  return response.blob()
}

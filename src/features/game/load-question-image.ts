import type { Cell } from './game'
import { getQuestionImage } from './game.functions'

export async function loadQuestionImage(code: string, cell: Cell, revision: string) {
  const response = await getQuestionImage({ data: { code, ...cell, revision } })
  if (response.status === 409) return null
  if (!response.ok) throw new Error('Image unavailable')
  return response.blob()
}

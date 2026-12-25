import type { Cell } from './game'
import { getQuestionImage } from './game.functions'
import type { Result } from '@/lib/result'

async function fetchImage(
  code: string,
  cell: Cell,
  revision: string,
): Promise<Result<Blob, 'stale' | 'unavailable'>> {
  try {
    const response = await getQuestionImage({ data: { code, ...cell, revision } })
    if (response.status === 409) return { success: false, error: 'stale' }
    if (!response.ok) return { success: false, error: 'unavailable' }
    return { success: true, data: await response.blob() }
  } catch {
    return { success: false, error: 'unavailable' }
  }
}

let cached: { revision: string; request: ReturnType<typeof fetchImage> } | undefined

export function preloadQuestionImage(code: string, cell: Cell, revision: string) {
  if (cached?.revision !== revision)
    cached = { revision, request: fetchImage(code, cell, revision) }
}

export function discardQuestionImage(revision: string) {
  if (cached?.revision === revision) cached = undefined
}

export async function loadQuestionImage(code: string, cell: Cell, revision: string) {
  const existing = cached?.revision === revision ? cached.request : undefined
  if (existing) {
    const result = await existing
    if (result.success || result.error === 'stale') return result
  }
  const request = fetchImage(code, cell, revision)
  cached = { revision, request }
  const result = await request
  if (!result.success && cached?.request === request) cached = undefined
  return result
}

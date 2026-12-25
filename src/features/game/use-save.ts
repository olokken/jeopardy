import { useRouter } from '@tanstack/react-router'
import { startTransition, useRef, useState } from 'react'
import type { Game } from './game'

const pendingPrefix = 'pending-'

export function pendingId(index: number) {
  return pendingPrefix + index
}

export function isPendingId(id: string) {
  return id.startsWith(pendingPrefix)
}

interface SaveOptions {
  update?: (draft: Game) => void
  onSaved?: () => void
  onFailed?: () => void
}

interface Change extends SaveOptions {
  request: () => Promise<unknown>
}

export type Save = ReturnType<typeof useSave>['save']

export function useSave(loaded: Game, disconnected: boolean) {
  const router = useRouter()
  const queue = useRef<Change[]>([])
  const [batch, setBatch] = useState<{ base: Game; changes: Change[] }>()
  const [refreshError, setRefreshError] = useState<Error>()
  const [hasFailed, setHasFailed] = useState(false)

  function save(request: Change['request'], options: SaveOptions = {}) {
    if (disconnected) return
    const change = { request, ...options }
    const pending = queue.current
    if (!pending.length) setHasFailed(false)
    pending.push(change)
    setBatch((current) => ({
      base: current?.base ?? loaded,
      changes: [...(current?.changes ?? []), change],
    }))
    if (pending.length === 1) startTransition(() => flush(pending))
  }

  async function flush(pending: Change[]) {
    // Keep one baseline across refreshes so an acknowledged click is never applied twice.
    const saved: Change[] = []
    while (pending[0]) {
      const next = pending[0]
      try {
        await next.request()
        saved.push(next)
      } catch {
        if (next.onFailed) next.onFailed()
        else setHasFailed(true)
        setBatch(
          (current) =>
            current && { ...current, changes: current.changes.filter((item) => item !== next) },
        )
      }
      if (pending.length === 1 && saved.length) {
        try {
          await router.invalidate({ sync: true })
        } catch (cause) {
          setRefreshError(new Error('Could not refresh the saved game', { cause }))
        }
      }
      pending.shift()
    }
    setBatch(undefined)
    for (const item of saved) item.onSaved?.()
  }

  if (refreshError) throw refreshError
  const game = batch ? structuredClone(batch.base) : loaded
  for (const change of batch?.changes ?? []) change.update?.(game)
  const isEditingBlocked = batch?.changes.some((change) => !change.update) ?? false
  return { game, save, isSaving: !!batch, hasFailed, isEditingBlocked }
}

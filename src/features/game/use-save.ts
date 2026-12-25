import { useRouter } from '@tanstack/react-router'
import { startTransition, useRef, useState } from 'react'
import type { Game } from './game'

interface SaveOptions {
  update?: (draft: Game) => void
  onSaved?: () => void
  onFailed?: () => void
}

interface Change extends SaveOptions {
  request: () => Promise<unknown>
}

export type Save = ReturnType<typeof useSave>['save']

export function useSave(loaded: Game) {
  const router = useRouter()
  const queue = useRef<Change[]>([])
  const [batch, setBatch] = useState<{ base: Game; changes: Change[] }>()
  const [hasFailed, setHasFailed] = useState(false)

  function save(request: Change['request'], options: SaveOptions = {}) {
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
        } catch {
          setHasFailed(true)
        }
      }
      pending.shift()
    }
    setBatch(undefined)
    for (const item of saved) item.onSaved?.()
  }

  const game = batch ? structuredClone(batch.base) : loaded
  for (const change of batch?.changes ?? []) change.update?.(game)
  const isDeleting = batch?.changes.some((change) => !change.update) ?? false
  return { game, save, isSaving: !!batch, hasFailed, isDeleting }
}

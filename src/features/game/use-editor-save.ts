import { startTransition, useRef, useState } from 'react'
import type { Game } from './game'
import { notFound } from '@tanstack/react-router'
import type { Result } from '@/lib/result'
import { getGame } from './game.functions'

interface SaveOptions {
  update: (draft: Game) => void
  onSaved?: () => void
  onFailed?: () => void
}

interface Change extends Pick<SaveOptions, 'onSaved' | 'onFailed'> {
  request: (version: number) => Promise<unknown>
  preview: Game
}

export type EditorSave = ReturnType<typeof useEditorSave>['save']

async function reloadGame(code: string): Promise<Result<Game, 'offline' | 'missing'>> {
  const result = await getGame({ data: { code } }).catch(() => undefined)
  if (result === undefined) return { success: false, error: 'offline' }
  if (result === null) return { success: false, error: 'missing' }
  return { success: true, data: result }
}

export function useEditorSave(loaded: Game, disconnected: boolean, discardDialogs: () => void) {
  const queue = useRef<Change[]>([])
  const [preview, setPreview] = useState<Game>()
  const [confirmed, setConfirmed] = useState<Game>()
  const [status, setStatus] = useState<'ready' | 'blocked' | 'offline' | 'missing'>('ready')
  const [hasFailed, setHasFailed] = useState(false)
  const latest = confirmed && (confirmed.version ?? 0) >= (loaded.version ?? 0) ? confirmed : loaded
  const game = preview ?? latest
  const isEditingBlocked = status !== 'ready'
  const [previousVersion, setPreviousVersion] = useState(game.version ?? 0)
  const [editorKey, setEditorKey] = useState(0)
  const [hasRemoteChange, setHasRemoteChange] = useState(false)
  const version = game.version ?? 0
  if (previousVersion !== version) {
    setPreviousVersion(version)
    if (!preview && version > previousVersion) {
      setEditorKey((key) => key + 1)
      setHasRemoteChange(true)
      discardDialogs()
    }
  }

  if (status === 'missing') throw notFound()

  function save(request: Change['request'], { update, ...callbacks }: SaveOptions) {
    if (disconnected || isEditingBlocked) return
    const pending = queue.current
    const next = structuredClone(pending.at(-1)?.preview ?? latest)
    update(next)
    next.version = (next.version ?? 0) + 1
    pending.push({ request, ...callbacks, preview: next })
    setHasFailed(false)
    setPreview(next)
    setHasRemoteChange(false)
    if (pending.length === 1) startTransition(() => flush(pending, latest))
  }

  async function flush(pending: Change[], base: Game) {
    let saved = base
    while (pending[0]) {
      const next = pending[0]
      try {
        await next.request(saved.version ?? 0)
      } catch {
        const discarded = pending.splice(0)
        setEditorKey((key) => key + 1)
        setHasFailed(true)
        setPreview(undefined)
        setConfirmed(saved)
        if (discarded.length > 1 || !next.onFailed) discardDialogs()
        else next.onFailed()
        setStatus('blocked')
        await refresh(saved)
        return
      }
      saved = next.preview
      next.onSaved?.()
      if (pending.length === 1) await refresh(saved)
      pending.shift()
    }
    setPreview(undefined)
  }

  async function refresh(previous: Game) {
    const result = await reloadGame(previous.code)
    // A new edit during the read belongs to the same batch. Refresh again at its end.
    if (queue.current.length > 1) return
    if (!result.success) {
      setConfirmed(previous)
      discardDialogs()
      setStatus(result.error)
      return
    }
    if (result.data.version !== previous.version) discardDialogs()
    setConfirmed(result.data)
    setStatus('ready')
  }

  function retry() {
    setStatus('blocked')
    startTransition(() => refresh(latest))
  }

  return {
    game,
    save,
    isEditingBlocked,
    isSaving: !!preview,
    hasFailed: hasFailed && !isEditingBlocked,
    editorKey,
    hasRemoteChange,
    retry: status === 'offline' ? retry : undefined,
  }
}

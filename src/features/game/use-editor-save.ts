import { startTransition, useRef, useState } from 'react'
import type { Game } from './game'
import { loadGame } from './load-game'

interface SaveOptions {
  update?: (draft: Game) => void
  onSaved?: () => void
  onFailed?: () => void
}

interface Change extends SaveOptions {
  request: (version: number) => Promise<unknown>
  preview: Game
}

export type EditorSave = ReturnType<typeof useEditorSave>['save']

function apply(game: Game, change: SaveOptions) {
  const draft = structuredClone(game)
  change.update?.(draft)
  draft.version = (game.version ?? 0) + 1
  return draft
}

export function useEditorSave(loaded: Game, disconnected: boolean, discardDialogs: () => void) {
  const queue = useRef<Change[]>([])
  const [preview, setPreview] = useState<Game>()
  const [confirmed, setConfirmed] = useState<Game>()
  const [status, setStatus] = useState<'ready' | 'blocked' | 'offline'>('ready')
  const [hasFailed, setHasFailed] = useState(false)
  const latest = confirmed && (confirmed.version ?? 0) >= (loaded.version ?? 0) ? confirmed : loaded
  const game = preview ?? latest
  const isEditingBlocked = status !== 'ready'
  const [previousVersion, setPreviousVersion] = useState(game.version ?? 0)
  const [externalVersion, setExternalVersion] = useState(0)
  const [hasRemoteChange, setHasRemoteChange] = useState(false)
  const version = game.version ?? 0
  if (previousVersion !== version) {
    setPreviousVersion(version)
    if (!preview && version > previousVersion) {
      setExternalVersion(version)
      setHasRemoteChange(true)
      discardDialogs()
    }
  }

  function save(request: Change['request'], options: SaveOptions = {}) {
    if (disconnected || isEditingBlocked) return
    const pending = queue.current
    const next = apply(pending.at(-1)?.preview ?? latest, options)
    pending.push({ request, ...options, preview: next })
    setHasFailed(false)
    if (!options.update) setStatus('blocked')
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
        setHasFailed(true)
        setPreview(undefined)
        setConfirmed(saved)
        if (discarded.length > 1 || !next.onFailed) discardDialogs()
        else next.onFailed()
        await recover(saved)
        return
      }
      saved = next.preview
      next.onSaved?.()
      if (pending.length === 1) {
        try {
          const refreshed = await loadGame(base.code)
          if (pending.length === 1) setConfirmed(refreshed)
        } catch {
          if (pending.length === 1) {
            setConfirmed(saved)
            discardDialogs()
            setStatus('offline')
          }
        }
      }
      pending.shift()
    }
    setPreview(undefined)
    setStatus((current) => (current === 'offline' ? current : 'ready'))
  }

  async function recover(previous: Game) {
    setStatus('blocked')
    try {
      const refreshed = await loadGame(previous.code)
      if (refreshed.version !== previous.version) discardDialogs()
      setConfirmed(refreshed)
      setStatus('ready')
    } catch {
      discardDialogs()
      setStatus('offline')
    }
  }

  return {
    game,
    save,
    isEditingBlocked,
    isSaving: !!preview,
    hasFailed: hasFailed && !isEditingBlocked,
    externalVersion,
    hasRemoteChange,
    retry: status === 'offline' ? () => startTransition(() => recover(latest)) : undefined,
  }
}

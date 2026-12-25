import { notFound } from '@tanstack/react-router'
import { useState, useEffect } from 'react'
import { liveGameSchema, type Game } from './game'

export function useLiveGame(loaded: Game) {
  const { code } = loaded
  const [latest, setLatest] = useState<Game | null>()
  const [disconnected, setDisconnected] = useState(false)
  useEffect(() => {
    if (typeof EventSource === 'undefined') return
    let source: EventSource
    let timeout: number
    function retry() {
      source.close()
      setDisconnected(true)
      window.clearTimeout(timeout)
      timeout = window.setTimeout(connect, 1500)
    }
    function watch() {
      window.clearTimeout(timeout)
      timeout = window.setTimeout(retry, 25000)
    }
    function connect() {
      source = new EventSource('/games/' + encodeURIComponent(code) + '/live')
      watch()
      source.addEventListener('heartbeat', watch)
      source.onerror = retry
      source.onmessage = (event: MessageEvent<string>) => {
        try {
          const game = liveGameSchema.nullable().parse(JSON.parse(event.data))
          if (game && game.code !== code) return retry()
          setLatest(game)
        } catch {
          return retry()
        }
        setDisconnected(false)
        watch()
      }
    }
    connect()
    window.addEventListener('offline', retry)
    return () => {
      window.removeEventListener('offline', retry)
      source.close()
      window.clearTimeout(timeout)
    }
  }, [code])
  if (latest === null) throw notFound()
  const game =
    latest?.code === code && (latest.version ?? 0) >= (loaded.version ?? 0) ? latest : loaded
  return { game, disconnected }
}

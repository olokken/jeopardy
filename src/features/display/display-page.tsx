import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { GameLoadError } from '@/features/game/components/game-load-error'
import { GameNotFound } from '@/features/game/components/game-not-found'
import { Reconnecting } from '@/features/game/components/reconnecting'
import { loadGame } from '@/features/game/load-game'
import { useLiveGame } from '@/features/game/use-live-game'
import { FullScreenButton } from '@/features/play/components/full-screen-button'
import { GameScreen } from '@/features/play/components/game-screen'

export const Route = createFileRoute('/games/$code/display')({
  loader: ({ params }) => loadGame(params.code),
  component: DisplayPage,
  notFoundComponent: GameNotFound,
  errorComponent: GameLoadError,
})

function DisplayPage() {
  const { game, disconnected } = useLiveGame(Route.useLoaderData())
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    let timer: number
    function show() {
      setVisible(true)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setVisible(false), 2500)
    }
    show()
    window.addEventListener('pointermove', show)
    window.addEventListener('pointerdown', show)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointermove', show)
      window.removeEventListener('pointerdown', show)
    }
  }, [])
  return (
    <main className="flex h-svh flex-col gap-3 p-4">
      {disconnected && <Reconnecting />}
      <GameScreen game={game} />
      {visible && (
        <div className="fixed right-3 top-3 rounded-lg bg-background/90">
          <FullScreenButton />
        </div>
      )}
    </main>
  )
}

import { createFileRoute } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { GameLoadError } from '@/features/game/components/game-load-error'
import { GameNotFound } from '@/features/game/components/game-not-found'
import { DisplayLink } from '@/features/game/components/display-link'
import { Reconnecting } from '@/features/game/components/reconnecting'
import { useLiveGame } from '@/features/game/use-live-game'
import { countQuestions } from '@/features/game/game'
import { playGame } from '@/features/game/game.functions'
import { GameScreen } from './components/game-screen'
import { useSave } from '@/features/game/use-save'
import { SaveError } from '@/features/game/components/save-error'
import { loadGame } from '@/features/game/load-game'
import { FullScreenButton } from './components/full-screen-button'
export const Route = createFileRoute('/games/$code/play')({
  loader: ({ params }) => loadGame(params.code),
  component: PlayPage,
  notFoundComponent: GameNotFound,
  errorComponent: GameLoadError,
})

function PlayPage() {
  const live = useLiveGame(Route.useLoaderData())
  const { game, save, hasFailed } = useSave(live.game, live.disconnected)
  function end() {
    save(() => playGame({ data: { code: game.code, action: { type: 'end' } } }), {
      update(draft) {
        draft.play = { type: 'ranking' }
      },
    })
  }
  return (
    <>
      {live.disconnected && <Reconnecting />}
      <main inert={live.disconnected} className="flex h-svh flex-col gap-3 p-4">
        {hasFailed && <SaveError />}
        <GameScreen game={game} save={save} />
        <div className="flex flex-wrap justify-end gap-2">
          <DisplayLink code={game.code} />
          <FullScreenButton />
          {game.play?.type !== 'ranking' && countQuestions(game) > 0 && (
            <Button variant="ghost" onClick={end}>
              End game
            </Button>
          )}
        </div>
      </main>
    </>
  )
}

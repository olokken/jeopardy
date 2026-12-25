import { Link, createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { GameLoadError } from '@/features/game/components/game-load-error'
import { GameNotFound } from '@/features/game/components/game-not-found'
import {
  countQuestions,
  findCategory,
  findQuestion,
  getPoints,
  type Cell,
} from '@/features/game/game'
import { useSave } from '@/features/game/use-save'
import { SaveError } from '@/features/game/components/save-error'
import { loadGame } from '@/features/game/load-game'
import { FullScreenButton } from './components/full-screen-button'
import { OpenQuestion } from './components/open-question'
import { PlayBoard } from './components/play-board'
import { Ranking } from './components/ranking'
import { Scoreboard } from './components/scoreboard'

export const Route = createFileRoute('/games/$code/play')({
  loader: ({ params }) => loadGame(params.code),
  component: PlayPage,
  notFoundComponent: GameNotFound,
  errorComponent: GameLoadError,
})

function PlayPage() {
  const { game, save, hasFailed } = useSave(Route.useLoaderData())
  const [openCell, setOpenCell] = useState<Cell | null>(null)
  const [hasEnded, setHasEnded] = useState(false)
  const openQuestion = openCell && findQuestion(game, openCell)

  function handleEnd() {
    setOpenCell(null)
    setHasEnded(true)
  }

  if (countQuestions(game) === 0) {
    return (
      <main className="mx-auto flex min-h-svh max-w-2xl flex-col items-start justify-center gap-4 p-6">
        <h1 className="text-2xl font-semibold">This board has no questions yet</h1>
        <Button asChild>
          <Link to="/games/$code" params={{ code: game.code }}>
            Write questions
          </Link>
        </Button>
      </main>
    )
  }

  if (hasEnded) {
    return (
      <main className="flex min-h-svh flex-col p-6">
        {hasFailed && <SaveError />}
        <Ranking game={game} onClose={() => setHasEnded(false)} />
      </main>
    )
  }

  return (
    <main className="flex h-svh flex-col gap-3 p-4">
      {hasFailed && <SaveError />}
      {openCell && openQuestion ? (
        <OpenQuestion
          save={save}
          code={game.code}
          cell={openCell}
          categoryName={findCategory(game, openCell.categoryId)?.name ?? ''}
          question={openQuestion}
          onClose={() => setOpenCell(null)}
        />
      ) : (
        <PlayBoard game={game} onOpen={setOpenCell} />
      )}
      <Scoreboard
        save={save}
        game={game}
        openPoints={openCell && openQuestion ? getPoints(openCell.row) : null}
      />
      <div className="flex justify-end gap-2">
        <FullScreenButton />
        <Button variant="ghost" onClick={handleEnd}>
          End game
        </Button>
      </div>
    </main>
  )
}

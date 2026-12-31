import { Link } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import {
  countQuestions,
  findCategory,
  findQuestion,
  getPoints,
  type Game,
  type Cell,
} from '@/features/game/game'
import { playGame } from '@/features/game/game.functions'
import type { Save } from '@/features/game/use-save'
import { OpenQuestion } from './open-question'
import { PlayBoard } from './play-board'
import { Ranking } from './ranking'
import { Scoreboard } from './scoreboard'

export function GameScreen({ game, save }: { game: Game; save?: Save }) {
  const { code, play } = game
  function open(cell: Cell) {
    const id = crypto.randomUUID()
    save?.(() => playGame({ data: { code, action: { type: 'open', ...cell, id } } }), {
      update(draft) {
        draft.play = { ...cell, id, type: 'question', revealed: false }
      },
    })
  }
  function resume() {
    save?.(() => playGame({ data: { code, action: { type: 'resume' } } }), {
      update(draft) {
        delete draft.play
      },
    })
  }
  if (play?.type === 'ranking') return <Ranking game={game} onClose={save && resume} />
  if (!countQuestions(game))
    return (
      <div className="m-auto flex flex-col items-center gap-4">
        {save ? (
          <>
            <h1 className="text-2xl font-semibold">This board has no questions yet</h1>
            <Button asChild>
              <Link to="/games/$code" params={{ code }}>
                Write questions
              </Link>
            </Button>
          </>
        ) : (
          <h1 className="text-3xl font-semibold">Waiting for questions…</h1>
        )}
      </div>
    )
  const question = play && findQuestion(game, play)
  return (
    <>
      {play && question ? (
        <OpenQuestion
          key={play.id}
          save={save}
          code={code}
          play={play}
          categoryName={findCategory(game, play.categoryId)?.name ?? ''}
          question={question}
        />
      ) : (
        <>
          {game.requiresAscendingOrder && (
            <p className="text-center font-medium">
              Choose the lowest available question in each category.
            </p>
          )}
          <PlayBoard game={game} onOpen={save && open} />
        </>
      )}
      <Scoreboard save={save} game={game} openPoints={play ? getPoints(play.row) : null} />
    </>
  )
}

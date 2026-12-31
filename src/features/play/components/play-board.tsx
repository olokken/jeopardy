import { LockKeyhole } from 'lucide-react'
import { isQuestionLocked } from '../../../../convex/rules'
import { QuestionButton } from '@/features/game/components/question-button'
import { getPoints, getRows, type Cell, type Game } from '@/features/game/game'

export function PlayBoard({
  game,
  onOpen,
}: {
  game: Game
  onOpen: ((cell: Cell) => void) | undefined
}) {
  const { categories, rowCount } = game

  return (
    <div
      className="grid min-h-0 flex-1 gap-2"
      style={{
        gridTemplateColumns: `repeat(${categories.length}, minmax(0, 1fr))`,
        gridTemplateRows: `auto repeat(${rowCount}, minmax(0, 1fr))`,
      }}
    >
      {categories.map(({ id, name }) => (
        <h2
          key={id}
          className="flex items-center justify-center p-2 text-center text-[clamp(0.75rem,1.6vw,1.75rem)] leading-tight font-semibold wrap-anywhere"
        >
          {name}
        </h2>
      ))}
      {getRows(game).map((row) =>
        categories.map(({ id, name, questions }) => {
          const question = questions[row]
          const points = getPoints(row)
          if (!question) return <div key={id} />

          const locked = game.requiresAscendingOrder && isQuestionLocked(questions, row)
          const content = (
            <>
              {locked && <LockKeyhole className="size-[0.55em]" aria-hidden="true" />}
              {points}
            </>
          )
          const style = `h-full text-[clamp(1rem,3vw,3rem)] font-semibold tabular-nums ${question.isUsed ? 'opacity-30' : ''}`
          if (!onOpen)
            return (
              <div
                key={id}
                className={`${style} flex items-center justify-center gap-1.5 rounded-lg ${question.isUsed ? 'border' : 'bg-primary text-primary-foreground'} ${locked ? 'opacity-50' : ''}`}
              >
                {content}
                {locked && <span className="sr-only">, locked</span>}
              </div>
            )
          return (
            <QuestionButton
              code={game.code}
              cell={{ categoryId: id, row }}
              revision={question.imageRevision}
              key={id}
              variant={question.isUsed ? 'outline' : 'default'}
              disabled={locked}
              aria-label={`${name} for ${points}${question.isUsed ? ', used' : locked ? ', locked' : ''}`}
              onClick={() => onOpen({ categoryId: id, row })}
              className={style}
            >
              {content}
            </QuestionButton>
          )
        }),
      )}
    </div>
  )
}

import { QRCodeSVG } from 'qrcode.react'
import { getSpotifyTrackUrl } from '@/features/game/spotify'
import { Button } from '@/components/ui/button'
import { QuestionImage } from '@/features/game/components/question-image'
import { findQuestion, getPoints, type Game, type Question } from '@/features/game/game'
import { playGame, setQuestionUsed } from '@/features/game/game.functions'
import type { Save } from '@/features/game/use-save'

interface OpenQuestionProps {
  save: Save | undefined
  code: string
  play: Extract<Game['play'], { type: 'question' }>
  categoryName: string
  question: Question
}

export function OpenQuestion({ save, code, play, categoryName, question }: OpenQuestionProps) {
  const { categoryId, row, id, revealed: isAnswerShown } = play
  const cell = { categoryId, row }
  function close() {
    save?.(() => playGame({ data: { code, action: { type: 'close', id } } }), {
      update(draft) {
        delete draft.play
      },
    })
  }
  function reveal() {
    save?.(() => playGame({ data: { code, action: { type: 'reveal', id } } }), {
      update(draft) {
        draft.play = { ...play, revealed: true }
      },
    })
  }

  const text = isAnswerShown ? question.answer : question.question
  const imageRevision = isAnswerShown ? question.answerImageRevision : question.imageRevision

  function handleUsedChange() {
    save?.(() => setQuestionUsed({ data: { code, id, ...cell, isUsed: !question.isUsed } }), {
      update(draft) {
        delete draft.play
        const target = findQuestion(draft, cell)
        if (target) target.isUsed = !question.isUsed
      },
    })
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-4">
      <h2 className="text-center text-xl text-muted-foreground">
        {categoryName} for {getPoints(cell.row)}
      </h2>
      <div
        key={isAnswerShown ? 'answer' : 'question'}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto text-center text-[clamp(1.5rem,4vw,4rem)] leading-tight wrap-anywhere whitespace-pre-wrap"
      >
        <div className="m-auto flex w-full max-w-6xl flex-col gap-8">
          {text && <p className="font-semibold">{text}</p>}
          {imageRevision && (
            <QuestionImage
              key={imageRevision}
              alt={isAnswerShown ? 'Answer image' : 'Question image'}
              revision={imageRevision}
              size={isAnswerShown ? question.answerImageSize : question.imageSize}
              code={code}
              cell={cell}
              display={!save}
              enlarge
            />
          )}
          {question.song && !isAnswerShown && (
            <QRCodeSVG
              role="img"
              aria-label="Song QR code"
              value={getSpotifyTrackUrl(question.song.trackId)}
              size={224}
              marginSize={4}
              className="size-[clamp(9rem,30vh,16rem)] self-center rounded-lg"
            />
          )}
        </div>
      </div>
      {save && (
        <div className="flex flex-wrap justify-center gap-2">
          <Button size="lg" variant="outline" onClick={close}>
            Back to board
          </Button>
          {!isAnswerShown && (
            <Button size="lg" onClick={reveal}>
              Show answer
            </Button>
          )}
          <Button
            size="lg"
            variant={isAnswerShown ? 'default' : 'outline'}
            onClick={handleUsedChange}
          >
            {question.isUsed ? 'Mark as unused' : 'Done'}
          </Button>
        </div>
      )}
    </section>
  )
}

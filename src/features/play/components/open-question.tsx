import { QRCodeSVG } from 'qrcode.react'
import { getSpotifyTrackUrl } from '@/features/game/spotify'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { QuestionImage } from '@/features/game/components/question-image'
import { SaveError } from '@/features/game/components/save-error'
import { getPoints, type Cell, type Question } from '@/features/game/game'
import { setQuestionUsed } from '@/features/game/game.functions'
import { useSave } from '@/features/game/use-save'

interface OpenQuestionProps {
  code: string
  cell: Cell
  categoryName: string
  question: Question
  onClose: () => void
}

export function OpenQuestion({ code, cell, categoryName, question, onClose }: OpenQuestionProps) {
  const { save, isSaving, hasFailed } = useSave()
  const [isAnswerShown, setIsAnswerShown] = useState(false)

  const answer = useRef<HTMLParagraphElement>(null)

  function scrollAnswerIntoView() {
    answer.current?.scrollIntoView?.({ block: 'nearest' })
  }

  useEffect(() => {
    if (isAnswerShown) scrollAnswerIntoView()
  }, [isAnswerShown])

  function handleUsedChange() {
    save(() => setQuestionUsed({ data: { code, ...cell, isUsed: !question.isUsed } }), {
      onSaved: onClose,
    })
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-4">
      <h2 className="text-center text-xl text-muted-foreground">
        {categoryName} for {getPoints(cell.row)}
      </h2>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto text-center text-[clamp(1.5rem,4vw,4rem)] leading-tight wrap-anywhere whitespace-pre-wrap">
        <div className="m-auto flex w-full max-w-6xl flex-col gap-8">
          {question.question && <p className="font-semibold">{question.question}</p>}
          {question.imageRevision && (
            <QuestionImage
              key={question.imageRevision}
              revision={question.imageRevision}
              size={question.imageSize}
              code={code}
              cell={cell}
              enlarge
              onLoad={scrollAnswerIntoView}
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
          {isAnswerShown && (
            <p ref={answer} className="border-t pt-8 text-muted-foreground">
              {question.answer}
            </p>
          )}
        </div>
      </div>
      {hasFailed && <SaveError />}
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="lg" variant="outline" disabled={isSaving} onClick={onClose}>
          Back to board
        </Button>
        {!isAnswerShown && (
          <Button size="lg" onClick={() => setIsAnswerShown(true)}>
            Show answer
          </Button>
        )}
        <Button
          size="lg"
          variant={isAnswerShown ? 'default' : 'outline'}
          disabled={isSaving}
          onClick={handleUsedChange}
        >
          {question.isUsed ? 'Mark as unused' : 'Done'}
        </Button>
      </div>
    </section>
  )
}

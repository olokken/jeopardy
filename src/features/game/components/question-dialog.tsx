import { useState, type SubmitEvent } from 'react'
import { questionTextSchema, TEXT_MAX_LENGTH } from '../../../../convex/rules'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { findCategory, findQuestion, getPoints, type Cell, type Game } from '../game'
import { clearQuestion, saveQuestion } from '../game.functions'
import { useSave } from '../use-save'
import { SaveError } from './save-error'

interface QuestionDialogProps {
  game: Game
  cell: Cell
  onClose: () => void
}

export function QuestionDialog({ game, cell, onClose }: QuestionDialogProps) {
  const { save, isSaving, hasFailed } = useSave()
  const [error, setError] = useState<string>()
  const question = findQuestion(game, cell)
  const category = findCategory(game, cell.categoryId)

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = questionTextSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)))
    setError(text.error?.issues[0]?.message)
    if (!text.success) return

    save(() => saveQuestion({ data: { code: game.code, ...cell, ...text.data } }), {
      onSaved: onClose,
    })
  }

  function handleClear() {
    save(() => clearQuestion({ data: { code: game.code, ...cell } }), { onSaved: onClose })
  }

  function handleOpenChange() {
    if (!isSaving) onClose()
  }

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>
              {category?.name} for {getPoints(cell.row)}
            </DialogTitle>
            <DialogDescription>
              Players see the question first. You choose when to show the answer.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="question">Question</Label>
            <Textarea
              id="question"
              name="question"
              required
              maxLength={TEXT_MAX_LENGTH}
              defaultValue={question?.question}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="answer">Answer</Label>
            <Textarea
              id="answer"
              name="answer"
              required
              maxLength={TEXT_MAX_LENGTH}
              defaultValue={question?.answer}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {hasFailed && <SaveError />}
          <DialogFooter>
            {question && (
              <Button
                type="button"
                variant="destructive"
                disabled={isSaving}
                onClick={handleClear}
                className="sm:mr-auto"
              >
                Clear question
              </Button>
            )}
            <Button type="submit" disabled={isSaving}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

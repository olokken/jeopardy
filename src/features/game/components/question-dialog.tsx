import { useState, useTransition, type SubmitEvent } from 'react'
import { questionSchema, TEXT_MAX_LENGTH } from '../../../../convex/rules'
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
import { clearQuestion, saveQuestion, uploadQuestion } from '../game.functions'
import { useSave } from '../use-save'
import { prepareImage } from '../question-image'
import { QuestionImage } from './question-image'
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

  const [image, setImage] = useState<Blob | null>()
  const [isPreparing, startPreparing] = useTransition()
  const hasImage = image === undefined ? !!question?.hasImage : image !== null
  const busy = isSaving || isPreparing

  function selectImage(file: File | undefined) {
    if (!file || busy) return
    setError(undefined)
    startPreparing(async () => {
      try {
        const result = await prepareImage(file)
        if (result.success) setImage(result.data)
        else
          setError(
            result.error === 'tooLarge'
              ? 'Choose an image up to 20 MB.'
              : 'Choose a static JPEG, PNG, WebP or AVIF image.',
          )
      } catch {
        setError('Could not process the image. Try another file or browser.')
      }
    })
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const text = questionSchema.safeParse({
      ...Object.fromEntries(new FormData(event.currentTarget)),
      hasImage,
    })
    setError(text.error?.issues[0]?.message)
    if (!text.success) return
    const { question, answer } = text.data
    save(
      () => {
        const fields = { code: game.code, ...cell, question, answer }
        if (!image)
          return saveQuestion({ data: { ...fields, ...(image === null ? { image } : {}) } })
        const data = new FormData()
        for (const [key, value] of Object.entries(fields)) data.set(key, String(value))
        data.set('image', image, 'question')
        return uploadQuestion({ data })
      },
      {
        onSaved: onClose,
      },
    )
  }

  function handleClear() {
    save(() => clearQuestion({ data: { code: game.code, ...cell } }), { onSaved: onClose })
  }

  function handleOpenChange() {
    if (!isSaving) onClose()
  }

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent
        className="max-h-[95svh] overflow-y-auto sm:max-w-lg"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault()
          selectImage(event.dataTransfer.files[0])
        }}
        onPaste={(event) => {
          const file = event.clipboardData.files[0]
          if (file) {
            event.preventDefault()
            selectImage(file)
          }
        }}
      >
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
              disabled={isSaving}
              maxLength={TEXT_MAX_LENGTH}
              defaultValue={question?.question}
            />
          </div>
          <div className="flex flex-col gap-2">
            {hasImage && <QuestionImage code={game.code} cell={cell} local={image} />}
            <div className="flex items-center gap-2 rounded-md border border-dashed p-3">
              <Button asChild variant="outline" size="sm">
                <label className="relative cursor-pointer">
                  {hasImage ? 'Replace image' : 'Add image'}
                  <input
                    className="absolute inset-0 w-full cursor-pointer opacity-0"
                    type="file"
                    disabled={busy}
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={(event) => {
                      selectImage(event.target.files?.[0])
                      event.target.value = ''
                    }}
                  />
                </label>
              </Button>
              {hasImage && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    setImage(null)
                    setError(undefined)
                  }}
                >
                  Remove image
                </Button>
              )}
              <span className="text-xs text-muted-foreground">
                {isPreparing ? 'Preparing…' : 'or drop or paste'}
              </span>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="answer">Answer</Label>
            <Textarea
              id="answer"
              name="answer"
              disabled={isSaving}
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
                disabled={busy}
                onClick={handleClear}
                className="sm:mr-auto"
              >
                Clear question
              </Button>
            )}
            <Button type="submit" disabled={busy}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

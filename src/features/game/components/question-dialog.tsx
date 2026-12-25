import { useState, type SubmitEvent } from 'react'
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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { getSpotifyTrackUrl } from '@/features/song/spotify'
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
  const [hasSong, setHasSong] = useState(Boolean(question?.song))

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const link = form.get('link')
    const trackId =
      /^https:\/\/open\.spotify\.com\/(?:intl-[a-z]{2}\/)?track\/([^/?#]+)\/?(?:[?#].*)?$/.exec(
        typeof link === 'string' ? link.trim() : '',
      )?.[1]
    const result = questionSchema.safeParse({
      question: form.get('question'),
      answer: form.get('answer'),
      ...(hasSong && {
        song: { trackId: trackId ?? '', start: form.get('start'), end: form.get('end') },
      }),
    })
    if (!result.success) {
      setError(result.error.issues[0]?.message)
      return
    }
    setError(undefined)

    save(() => saveQuestion({ data: { code: game.code, ...cell, ...result.data } }), {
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
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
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
          {hasSong && (
            <fieldset className="grid grid-cols-2 gap-3">
              <div className="col-span-2 grid gap-2">
                <Label htmlFor="link">Spotify track link</Label>
                <Input
                  id="link"
                  name="link"
                  required
                  placeholder="https://open.spotify.com/track/…"
                  defaultValue={question?.song && getSpotifyTrackUrl(question.song.trackId)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="start">Start (mm:ss)</Label>
                <Input
                  id="start"
                  name="start"
                  required
                  placeholder="00:45"
                  defaultValue={question?.song?.start}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="end">End (mm:ss)</Label>
                <Input
                  id="end"
                  name="end"
                  required
                  placeholder="01:05"
                  defaultValue={question?.song?.end}
                />
              </div>
              <p className="col-span-2 text-sm text-muted-foreground">
                Scan the QR code during play, then seek and pause manually in Spotify.
              </p>
            </fieldset>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={isSaving}
            onClick={() => {
              setHasSong(!hasSong)
              setError(undefined)
            }}
          >
            {hasSong ? 'Remove song' : 'Add song'}
          </Button>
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

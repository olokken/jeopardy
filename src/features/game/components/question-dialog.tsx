import { useTransition, useState, type SubmitEvent } from 'react'
import { willHaveImage, questionSchema, TEXT_MAX_LENGTH } from '../../../../convex/rules'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { getSpotifyTrackUrl } from '../spotify'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  findCategory,
  findQuestion,
  getPoints,
  type Cell,
  type Game,
  type ImageSize,
  type Question,
} from '../game'
import { clearQuestion, saveQuestion, uploadQuestion } from '../game.functions'
import type { Save } from '../use-save'
import { prepareImage } from '../question-image'
import { QuestionImage } from './question-image'
import { SaveError } from './save-error'

interface QuestionDialogProps {
  disconnected: boolean
  active: boolean
  save: Save
  game: Game
  cell: Cell
  onClose: () => void
}

function useQuestionFields(question: Question | null) {
  const [fields, setFields] = useState<{ question?: string; answer?: string; link?: string }>({})
  const [songEnabled, setHasSong] = useState<boolean>()
  const hasSong = songEnabled ?? Boolean(question?.song)
  const linkValue = question?.song ? getSpotifyTrackUrl(question.song.trackId) : ''
  return {
    hasSong,
    setHasSong,
    setFields,
    field: (name: 'question' | 'answer' | 'link') => {
      return {
        value: fields[name] ?? (name === 'link' ? linkValue : (question?.[name] ?? '')),
        onChange: ({ currentTarget }: { currentTarget: { value: string } }) =>
          setFields({ ...fields, [name]: currentTarget.value }),
      }
    },
  }
}

export function QuestionDialog({
  disconnected,
  active,
  save,
  game,
  cell,
  onClose,
}: QuestionDialogProps) {
  const [status, setStatus] = useState<'editing' | 'saving' | 'clearing' | 'failed'>('editing')
  const isClearing = status === 'clearing'
  const [error, setError] = useState<string>()
  const question = findQuestion(game, cell)
  const category = findCategory(game, cell.categoryId)
  const { hasSong, setHasSong, setFields, field } = useQuestionFields(question)
  const [preview, setPreview] = useState<{ file: File; size: ImageSize }>()
  const [image, setImage] = useState<Blob | null>()
  const [isPreparing, startPreparing] = useTransition()
  const { imageRevision: revision, imageSize } = question ?? {}
  const hasImage = willHaveImage(!!revision, image)
  const busy = [disconnected, isClearing, isPreparing, !category, cell.row >= game.rowCount].some(
    Boolean,
  )

  function selectImage(file: File | undefined) {
    if (!file || busy) return
    setError(undefined)
    startPreparing(async () => {
      const result = await prepareImage(file, (size) => setPreview({ file, size }))
      if (result.success) {
        setImage(result.data)
        return
      }
      setPreview(preview)
      const messages = {
        tooLarge: 'Choose an image up to 20 MB.',
        unsupported: 'Choose a static JPEG, PNG, WebP or AVIF image.',
        encodingFailed: 'Could not process the image. Try another file or browser.',
      }
      setError(messages[result.error])
    })
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const link = form.get('link')
    const trackId =
      /^https:\/\/open\.spotify\.com\/(?:intl-[a-z]{2}\/)?track\/([^/?#]+)\/?(?:[?#].*)?$/.exec(
        typeof link === 'string' ? link.trim() : '',
      )?.[1]
    const result = questionSchema.safeParse({
      hasImage,
      question: form.get('question'),
      answer: form.get('answer'),
      ...(hasSong && {
        song: { trackId: trackId ?? '' },
      }),
    })
    if (!result.success) {
      setError(result.error.issues[0]?.message)
      return
    }
    setError(undefined)

    const { question, answer, song } = result.data
    setStatus('saving')
    setFields({ question, answer, link: typeof link === 'string' ? link : '' })
    save(
      () => {
        const input = { code: game.code, ...cell, question, answer }
        if (!image)
          return saveQuestion({
            data: { ...input, ...(song && { song }), ...(image === null ? { image } : {}) },
          })
        const data = new FormData()
        for (const [key, value] of Object.entries(input)) data.set(key, String(value))
        if (song) data.set('trackId', song.trackId)
        data.set('image', image, 'question')
        return uploadQuestion({ data })
      },
      {
        onSaved: onClose,
        onFailed: () => setStatus('failed'),
        update(draft) {
          const target = findCategory(draft, cell.categoryId)
          if (!target) return
          const current = target.questions[cell.row]
          target.questions[cell.row] = {
            question,
            answer,
            ...(song && { song }),
            isUsed: current?.isUsed ?? false,
            ...(image === undefined &&
              current?.imageRevision && { imageRevision: current.imageRevision }),
            ...(image === undefined && current?.imageSize && { imageSize: current.imageSize }),
            ...(image && preview && { imageSize: preview.size }),
          }
        },
      },
    )
  }

  function handleClear() {
    if (busy) return
    setStatus('clearing')
    save(() => clearQuestion({ data: { code: game.code, ...cell } }), {
      onSaved: onClose,
      onFailed: () => setStatus('failed'),
    })
  }

  function handleOpenChange() {
    if (!isClearing) onClose()
  }

  if (!active || status === 'saving') return null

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
        <form inert={disconnected} onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            {disconnected && <p role="status">Reconnecting…</p>}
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
              disabled={isClearing}
              maxLength={TEXT_MAX_LENGTH}
              {...field('question')}
            />
          </div>
          <div className="flex flex-col gap-2">
            {(preview || hasImage) && (
              <QuestionImage
                key={revision}
                revision={revision}
                code={game.code}
                cell={cell}
                local={preview}
                size={imageSize}
              />
            )}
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
                      const file = event.target.files?.[0]
                      event.target.value = ''
                      selectImage(file)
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
                    setPreview(undefined)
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
              disabled={isClearing}
              required
              maxLength={TEXT_MAX_LENGTH}
              {...field('answer')}
            />
          </div>
          {hasSong && (
            <div className="grid gap-2">
              <Label htmlFor="link">Spotify track link</Label>
              <Input
                id="link"
                name="link"
                required
                placeholder="https://open.spotify.com/track/…"
                {...field('link')}
              />
              <p className="text-sm text-muted-foreground">
                Anyone who scans the QR code can see the track in Spotify.
              </p>
            </div>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={isClearing}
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
          {status === 'failed' && <SaveError />}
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

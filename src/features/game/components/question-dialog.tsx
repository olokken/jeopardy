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
import type { EditorSave } from '../use-editor-save'
import { prepareImage } from '../question-image'
import { QuestionImage } from './question-image'
import { SaveError } from './save-error'

interface QuestionDialogProps {
  disconnected: boolean
  active: boolean
  save: EditorSave
  game: Game
  cell: Cell
  onClose: () => void
}

type Preview = { file: File; size: ImageSize }
interface EditorQuestion extends Question {
  localImage?: Preview
  localAnswerImage?: Preview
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
  const question: EditorQuestion | null = findQuestion(game, cell)
  const category = findCategory(game, cell.categoryId)
  const { hasSong, setHasSong, setFields, field } = useQuestionFields(question)
  const clue = useImageField(
    question?.imageRevision,
    question?.imageSize,
    question?.localImage,
    setError,
  )
  const solution = useImageField(
    question?.answerImageRevision,
    question?.answerImageSize,
    question?.localAnswerImage,
    setError,
  )
  const image = clue.image
  const answerImage = solution.image
  const busy = [
    disconnected,
    isClearing,
    clue.isPreparing,
    solution.isPreparing,
    !category,
    cell.row >= game.rowCount,
  ].some(Boolean)

  function selectImage(target: EventTarget, file: File | undefined) {
    if (busy) return
    const field = target instanceof Element && target.closest('[data-answer]') ? solution : clue
    field.selectImage(file)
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
      hasImage: clue.hasImage,
      hasAnswerImage: solution.hasImage,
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
      (version) => {
        const input = { code: game.code, ...cell, question, answer, version }
        if (!image && !answerImage)
          return saveQuestion({
            data: {
              ...input,
              ...(song && { song }),
              ...(image === null ? { image } : {}),
              ...(answerImage === null ? { answerImage } : {}),
            },
          })
        const data = new FormData()
        for (const [key, value] of Object.entries(input)) data.set(key, String(value))
        if (song) data.set('trackId', song.trackId)
        if (image) data.set('image', image, 'question')
        if (image === null) data.set('image', 'remove')
        if (answerImage) data.set('answerImage', answerImage, 'answer')
        if (answerImage === null) data.set('answerImage', 'remove')
        return uploadQuestion({ data })
      },
      {
        onSaved: onClose,
        onFailed: () => setStatus('failed'),
        update(draft) {
          const target = findCategory(draft, cell.categoryId)
          if (!target) return
          const current = target.questions[cell.row]
          const imageSize = clue.imageSize
          const answerImageSize = solution.imageSize
          const updated: EditorQuestion = {
            question,
            answer,
            ...(song && { song }),
            isUsed: current?.isUsed ?? false,
            ...(image === undefined &&
              current?.imageRevision && { imageRevision: current.imageRevision }),
            ...(imageSize && { imageSize }),
            ...(clue.preview && { localImage: clue.preview }),
            ...(answerImage === undefined &&
              current?.answerImageRevision && { answerImageRevision: current.answerImageRevision }),
            ...(answerImageSize && { answerImageSize }),
            ...(solution.preview && { localAnswerImage: solution.preview }),
          }
          target.questions[cell.row] = updated
        },
      },
    )
  }

  function handleClear() {
    if (busy) return
    setStatus('clearing')
    save((version) => clearQuestion({ data: { code: game.code, ...cell, version } }), {
      update(draft) {
        const target = findCategory(draft, cell.categoryId)
        if (target) target.questions[cell.row] = null
      },
      onSaved: onClose,
      onFailed: () => setStatus('failed'),
    })
  }

  function handleOpenChange() {
    if (!isClearing) onClose()
  }

  if (!active || status === 'saving' || isClearing) return null

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent
        className="max-h-[95svh] overflow-y-auto sm:max-w-lg"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault()
          selectImage(event.target, event.dataTransfer.files[0])
        }}
        onPaste={(event) => {
          const file = event.clipboardData.files[0]
          if (file) {
            event.preventDefault()
            selectImage(event.target, file)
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
          <ImageField field={clue} code={game.code} cell={cell} busy={busy} />
          <div data-answer className="flex flex-col gap-2">
            <Label htmlFor="answer">Answer</Label>
            <Textarea
              id="answer"
              name="answer"
              disabled={isClearing}
              required={!solution.hasImage}
              maxLength={TEXT_MAX_LENGTH}
              {...field('answer')}
            />
            <ImageField field={solution} code={game.code} cell={cell} busy={busy} isAnswer />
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

function useImageField(
  revision: string | undefined,
  imageSize: ImageSize | undefined,
  local: Preview | undefined,
  setError: (message: string | undefined) => void,
) {
  const [preview, setPreview] = useState<Preview>()
  const [image, setImage] = useState<Blob | null>()
  const [isPreparing, startPreparing] = useTransition()
  const hasImage = willHaveImage(!!revision || !!local, image)
  function selectImage(file: File | undefined) {
    if (!file || isPreparing) return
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

  function remove() {
    setPreview(undefined)
    setImage(null)
    setError(undefined)
  }
  return {
    preview: preview ?? (image === undefined ? local : undefined),
    image,
    hasImage,
    revision,
    imageSize: image === undefined ? imageSize : preview?.size,
    isPreparing,
    selectImage,
    remove,
  }
}

function ImageField({
  field,
  code,
  cell,
  busy,
  isAnswer,
}: {
  field: ReturnType<typeof useImageField>
  code: string
  cell: Cell
  busy: boolean
  isAnswer?: boolean
}) {
  const { preview, hasImage, revision, imageSize, isPreparing, selectImage, remove } = field
  return (
    <div className="flex flex-col gap-2">
      {(preview || hasImage) && (
        <QuestionImage
          key={revision}
          revision={revision}
          code={code}
          alt={isAnswer ? 'Answer image' : 'Question image'}
          cell={cell}
          local={preview}
          size={imageSize}
        />
      )}
      <div className="flex flex-wrap items-center gap-2 rounded-md border border-dashed p-3">
        <Button asChild variant="outline" size="sm">
          <label className="relative cursor-pointer">
            {hasImage ? 'Replace' : 'Add'} {isAnswer ? 'answer image' : 'image'}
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
          <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={remove}>
            Remove {isAnswer ? 'answer image' : 'image'}
          </Button>
        )}
        <span className="text-xs text-muted-foreground">
          {isPreparing ? 'Preparing…' : 'or drop or paste'}
        </span>
      </div>
    </div>
  )
}

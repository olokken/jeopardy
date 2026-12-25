import { startTransition, useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import type { Cell } from '../game'
import { getQuestionImage } from '../game.functions'

interface QuestionImageProps {
  code: string
  cell: Cell
  enlarge?: boolean
  onLoad?: () => void
  local?: Blob | null | undefined
}

export function QuestionImage({
  code,
  cell: { categoryId, row },
  local,
  enlarge,
  onLoad,
}: QuestionImageProps) {
  const [url, setUrl] = useState<string>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    let source: string | undefined
    startTransition(async () => {
      try {
        let image = local
        if (!image) {
          const response = await getQuestionImage({ data: { code, categoryId, row } })
          if (!response.ok) throw new Error('Image unavailable')
          image = await response.blob()
        }
        if (!active) return
        source = URL.createObjectURL(image)
        setUrl(source)
        setFailed(false)
      } catch {
        if (active) setFailed(true)
      }
    })
    return () => {
      active = false
      if (source) URL.revokeObjectURL(source)
    }
  }, [code, categoryId, row, local, attempt])

  if (failed)
    return (
      <div className="text-sm">
        Could not load image.{' '}
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setFailed(false)
            setUrl(undefined)
            setAttempt(attempt + 1)
          }}
        >
          Retry
        </Button>
      </div>
    )
  if (!url)
    return (
      <span role="status" className="text-sm">
        Loading image…
      </span>
    )
  if (!enlarge)
    return (
      <img
        className="mx-auto max-h-48 object-contain"
        src={url}
        alt="Question image"
        onError={() => setFailed(true)}
      />
    )
  return (
    <Dialog>
      <DialogTrigger className="mx-auto cursor-zoom-in" aria-label="Enlarge image">
        <img
          className="max-h-[55svh] max-w-full object-contain"
          src={url}
          alt="Question image"
          onLoad={onLoad}
          onError={() => setFailed(true)}
        />
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={false}
        className="h-dvh max-w-full rounded-none bg-black p-0 sm:max-w-full"
      >
        <DialogTitle className="sr-only">Question image</DialogTitle>
        <DialogClose className="h-dvh w-full cursor-zoom-out" aria-label="Close image">
          <img className="size-full object-contain" src={url} alt="Question image" />
        </DialogClose>
      </DialogContent>
    </Dialog>
  )
}
